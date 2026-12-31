import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import {
  chooseTimer,
  limitAfterRefusal,
  newestLimit,
  nextLook,
  reconcile,
} from "../prototypes/quota-wait/decide.mjs";
import { createHub, toItems, toResults } from "../prototypes/quota-wait/github.mjs";
import { runReconcile, runReview, runStarts } from "../prototypes/quota-wait/run.mjs";
import { readSettings, settings } from "../prototypes/quota-wait/settings.mjs";
import { formatStatus, parseStatus } from "../prototypes/quota-wait/status.mjs";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const TIMER_DELAY = 5000;
const START = Date.parse("2026-12-06T15:00:00Z");

function randomFrom(seed) {
  let state = seed;
  return (below) => {
    state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;
    return state % below;
  };
}

const settle = () => new Promise((resolve) => setImmediate(resolve));

class Crash extends Error {}

function createWorld({ quota, announce, changed = settings, hourly = true, reviewMinutes = 0 }) {
  let now = START;
  let shaCount = 0;
  let queue = [];
  const world = {
    attempts: [],
    started: [],
    startedTooEarly: [],
    startedTwice: [],
    alarms: [],
    looks: [],
    crashes: 0,
    alwaysDies: undefined,
    mostRunning: 0,
    told: [],
    quota,
  };
  const pulls = new Map();
  const statuses = new Map();
  const closedResults = [];
  const inProgress = new Set();
  let alarm;

  const refusesUntil = () => world.quota.find(([from, to]) => now >= from && now < to)?.[1];
  const currentLimit = () =>
    newestLimit([...pulls.values()].map((sha) => parseStatus(statuses.get(sha))));

  const at = (time, run) => queue.push({ time, run });

  const hub = {
    now: () => now,
    readPullRequests: async () =>
      [...pulls].map(([number, sha]) => ({ number, sha, status: parseStatus(statuses.get(sha)) })),
    readClosedResults: async () => closedResults,
    readStatus: async (sha) => parseStatus(statuses.get(sha)),
    readAlarm: async () => alarm,
    setStatus: async (sha, status) =>
      statuses.set(sha, { ...formatStatus(status), createdAt: new Date(now).toISOString() }),
    startReview: async (number) => {
      const kinds = [...pulls.values()].map((sha) => parseStatus(statuses.get(sha)).kind);
      world.mostRunning = Math.max(
        world.mostRunning,
        kinds.filter((kind) => kind === "running").length,
      );
      world.started.push({ at: now, number });
      if (refusesUntil() !== undefined && now < currentLimit()?.until) {
        world.startedTooEarly.push({ at: now, number });
      }
      const sha = pulls.get(number);
      if (inProgress.has(sha)) {
        world.startedTwice.push({ at: now, number });
      }
      inProgress.add(sha);
      at(now, async () => {
        await review({ number, minutes: reviewMinutes });
        inProgress.delete(sha);
      });
    },
    setAlarm: async ({ until, timer }) => {
      if (world.timersBroken) {
        throw new Error("no timer");
      }
      const mine = { until };
      alarm = mine;
      world.alarms.push({ at: now, until, minutes: timer.minutes });
      at(now + timer.ms + TIMER_DELAY, async () => {
        if (alarm === mine) {
          alarm = undefined;
          await check({ wokenUntil: until });
        }
      });
    },
    cancelAlarm: async () => {
      alarm = undefined;
    },
    tellPerson: async (until) => world.told.push(until),
  };

  async function check(options) {
    world.looks.push(now);
    const plan = await runReconcile({ hub, settings: changed, ...options });
    await runStarts({ hub, numbers: plan.start.map(({ item }) => item.number) });
    return plan;
  }

  async function checkEveryHour() {
    at(now + HOUR, checkEveryHour);
    await check();
  }
  if (hourly) {
    at(START + 7 * MINUTE, checkEveryHour);
  }

  async function review({ minutes = 0, ...options }) {
    const reviewer = {
      review: async (item) => {
        if (world.crashes > 0 || world.alwaysDies === item.number) {
          world.crashes = Math.max(0, world.crashes - 1);
          throw new Crash();
        }
        const resetsAt = refusesUntil();
        world.attempts.push({
          at: now,
          number: item.number,
          refused: resetsAt !== undefined,
          byCommit: options.byCommit === true,
          limit: currentLimit(),
        });
        if (minutes > 0) {
          await new Promise((resolve) => at(now + minutes * MINUTE, resolve));
        }
        return resetsAt
          ? { refused: true, resetsAt: announce ? resetsAt : undefined }
          : { refused: false };
      },
    };
    let crashed = false;
    const reviewHub = {
      now: hub.now,
      readPullRequests: hub.readPullRequests,
      readStatus: hub.readStatus,
      setStatus: async (...parameters) => (crashed ? undefined : hub.setStatus(...parameters)),
    };
    const watched = {
      review: (item) =>
        reviewer.review(item).catch((error) => {
          crashed = true;
          throw error;
        }),
    };
    await runReview({ hub: reviewHub, reviewer: watched, settings: changed, ...options }).catch(
      (error) => {
        if (!(error instanceof Crash)) {
          throw error;
        }
      },
    );
  }

  return Object.assign(world, {
    at,
    statusOf: (number) => parseStatus(statuses.get(pulls.get(number))),
    alarm: () => alarm,
    loseAlarm: () => {
      alarm = undefined;
    },
    push(number, minutes = 0) {
      const previousSha = pulls.get(number);
      shaCount += 1;
      pulls.set(number, `sha${shaCount}`);
      const done = review({ number, minutes, byCommit: true, previousSha });
      return minutes > 0 ? settle() : done;
    },
    close(number) {
      const status = parseStatus(statuses.get(pulls.get(number)));
      if (status.kind === "reviewed") {
        closedResults.push(status);
      }
      pulls.delete(number);
    },
    check,
    async runUntil(end) {
      for (;;) {
        queue = queue.toSorted((a, b) => a.time - b.time);
        if (queue.length === 0 || queue[0].time > end) {
          break;
        }
        const next = queue.shift();
        now = Math.max(now, next.time);
        next.run();
        await settle();
      }
      now = end;
    },
  });
}

test("a status keeps everything that it says", () => {
  const limit = { until: START + HOUR, refusals: 2, refusedAt: START };
  for (const status of [
    { kind: "waiting", limit },
    { kind: "running", limit },
    { kind: "running", limit: undefined },
    { kind: "reviewed", startedAt: START - HOUR },
  ]) {
    const { description, state } = formatStatus(status);
    assert.ok(description.length <= 140);
    const read = parseStatus({ description, state, createdAt: "2026-12-06T15:00:00Z" });
    assert.deepEqual(read, { ...status, since: START });
  }
  assert.throws(() => parseStatus({ description: "other", state: "pending", createdAt: "" }));
});

test("the longest timer that fits is taken, and the shortest for the rest", () => {
  const minutesFor = (ms) => chooseTimer({ until: START + ms, now: START, settings }).minutes;
  assert.deepEqual(
    [113 * 60, 300, 90, 20, 6, 2, 0.5].map((minutes) => minutesFor(minutes * MINUTE)),
    [1440, 240, 60, 15, 5, 1, 1],
  );
});

test("without a named time the waits grow up to the last one", () => {
  let limit;
  const waits = [];
  for (let index = 0; index < 5; index += 1) {
    const now = limit?.until ?? START;
    limit = limitAfterRefusal({ resetsAt: undefined, limit, now, settings });
    waits.push((limit.until - limit.refusedAt) / MINUTE);
  }
  assert.deepEqual(waits, [60, 120, 240, 480, 480]);
});

test("a reset time in the past counts as unknown", () => {
  const limit = limitAfterRefusal({ resetsAt: START - HOUR, now: START, settings });
  assert.equal(limit.until, START + HOUR);
});

test("the time of a limit is never before the reset", () => {
  for (const past of [0, 1, 999]) {
    const resetsAt = START + HOUR + past;
    const { until } = limitAfterRefusal({ resetsAt, now: START, settings });
    assert.ok(until >= resetsAt && until - resetsAt < 1000);
  }
});

test("the settings accept a test at the reset itself, and no other zero", () => {
  const raw = JSON.parse(readFileSync("prototypes/quota-wait/settings.json", "utf8"));
  assert.equal(readSettings({ ...raw, minutesAfterReset: 0 }).afterResetMs, 0);
  for (const wrong of [
    { minutesAfterReset: -1 },
    { timerMinutes: [0] },
    { recheckMinutes: [] },
    { recheckMinutes: [0] },
    { recheckMaxMinutes: 0 },
  ]) {
    assert.throws(() => readSettings({ ...raw, ...wrong }), /settings\.json/u);
  }
});

test("without a limit a review sets no alarm", async () => {
  const world = createWorld({ quota: [], announce: true });
  await world.push(1);
  await world.push(2);
  await world.runUntil(START + 24 * HOUR);
  assert.equal(world.attempts.length, 2);
  assert.deepEqual([world.started, world.alarms], [[], []]);
});

test("a refused review writes its status and leaves the rest to a check", async () => {
  const world = createWorld({ quota: [[START, START + 5 * HOUR]], announce: true, hourly: false });
  await world.push(1);
  await world.runUntil(START + 24 * HOUR);
  assert.equal(world.statusOf(1).kind, "waiting");
  assert.deepEqual([world.attempts.length, world.looks, world.alarms], [1, [], []]);
});

test("a check before the reset sets one timer, and the same check again changes nothing", async () => {
  const world = createWorld({ quota: [[START, START + 5 * HOUR]], announce: true, hourly: false });
  await world.push(1);
  await world.push(2);
  await world.check();
  assert.deepEqual(world.alarms, [{ at: START, until: START + 5 * HOUR, minutes: 240 }]);
  const again = await world.check();
  assert.deepEqual(again, {
    start: [],
    update: [],
    setAlarm: undefined,
    cancelAlarm: false,
    tellPerson: false,
  });
  assert.equal(world.alarms.length, 1);
});

test("a check after the reset starts one review in the same run", async () => {
  const world = createWorld({ quota: [[START, START + 5 * HOUR]], announce: true, hourly: false });
  await world.push(2);
  await world.push(1);
  await world.runUntil(START + 5 * HOUR);
  assert.deepEqual(world.alarms, []);
  await world.check();
  assert.deepEqual(world.started, [{ at: START + 5 * HOUR, number: 1 }]);
});

test("two checks one after the other start no review twice", async () => {
  const world = createWorld({
    quota: [[START, START + 5 * HOUR]],
    announce: true,
    hourly: false,
    reviewMinutes: 3,
  });
  await world.push(1);
  await world.push(2);
  await world.runUntil(START + 5 * HOUR);
  await world.check();
  await world.check({ testNow: true });
  assert.deepEqual(
    world.started.map(({ number }) => number),
    [1],
  );
  assert.equal(world.alarms.length, 1);
});

test("the waits between the looks grow 1, 2, 5, 5 and end at the maximum", () => {
  const looks = [START];
  while (looks.at(-1) < START + settings.recheckMaxMs) {
    looks.push(nextLook({ since: START, now: looks.at(-1), settings }));
  }
  const waits = looks.slice(1).map((look, index) => (look - looks[index]) / MINUTE);
  assert.deepEqual(waits.slice(0, 5), [1, 2, 5, 5, 5]);
  assert.equal(waits.at(-1), 2);
  assert.equal(looks.at(-1), START + HOUR);
});

test("a late timer does not make the later looks more frequent", async () => {
  const world = createWorld({
    quota: [[START, START + HOUR]],
    announce: true,
    hourly: false,
    reviewMinutes: 50,
  });
  await world.push(1);
  await world.runUntil(START + HOUR);
  await world.check();
  await world.runUntil(START + HOUR + 49 * MINUTE);
  assert.equal(world.statusOf(1).kind, "running");
  assert.deepEqual(
    world.alarms.slice(0, 6).map(({ minutes }) => minutes),
    [1, 1, 1, 5, 5, 5],
  );
  await world.runUntil(START + 3 * HOUR);
  assert.equal(world.statusOf(1).kind, "reviewed");
  assert.equal(world.alarm(), undefined);
  assert.equal(world.started.length, 1);
});

test("the outage of December 6: one test after the reset, then the rest", async () => {
  const reset = Date.parse("2026-12-11T08:00:00Z");
  const world = createWorld({ quota: [[START, reset]], announce: true, reviewMinutes: 3 });
  for (const number of [1, 2, 3, 4, 5]) {
    await world.push(number);
    await world.runUntil(START + number * MINUTE);
  }
  const before = world.attempts.length;
  await world.runUntil(reset);
  assert.equal(world.attempts.length, before);
  assert.equal(world.statusOf(3).kind, "waiting");
  assert.ok(world.alarms.length <= 20, `${world.alarms.length} timers`);
  await world.runUntil(reset + HOUR);
  assert.deepEqual(
    world.started.map(({ number }) => number),
    [1, 2, 3, 4, 5],
  );
  const times = world.started.map(({ at }) => at);
  assert.ok(times[0] - reset <= 2 * MINUTE);
  assert.ok(times[0] < times[1] && times[1] === times[2]);
  assert.ok(times[2] < times[3] && times[3] === times[4]);
  assert.equal(world.alarm(), undefined);
  assert.equal(world.told.length, 1);
  assert.equal(world.mostRunning, settings.reviewsAtOnce);
});

test("a new refusal after the reset stops the others and moves the time", async () => {
  const world = createWorld({ quota: [[START, START + 5 * HOUR]], announce: true });
  await world.push(1);
  await world.push(2);
  world.quota.push([START + 5 * HOUR, START + 10 * HOUR]);
  await world.runUntil(START + 9 * HOUR);
  assert.equal(world.started.length, 1);
  assert.equal(world.statusOf(2).limit.until, START + 10 * HOUR);
  await world.runUntil(START + 11 * HOUR);
  assert.equal(world.statusOf(1).kind, "reviewed");
  assert.equal(world.statusOf(2).kind, "reviewed");
});

test("a new refusal stops a release that has begun", async () => {
  const world = createWorld({ quota: [[START, START + 5 * HOUR]], announce: true });
  for (const number of [1, 2, 3, 4, 5]) {
    await world.push(number);
  }
  await world.runUntil(START + 5 * HOUR - MINUTE);
  world.quota.push([START + 5 * HOUR + 70_000, START + 10 * HOUR]);
  await world.runUntil(START + 10 * HOUR - MINUTE);
  assert.deepEqual(
    world.started.map(({ number }) => number),
    [1, 2, 3],
  );
  for (const number of [2, 3, 4, 5]) {
    assert.equal(world.statusOf(number).limit.until, START + 10 * HOUR);
  }
});

test("without a named time the tests come after 1, 2, 4 and 8 hours", async () => {
  const world = createWorld({ quota: [[START, START + 20 * HOUR]], announce: false });
  await world.push(1);
  await world.push(2);
  await world.runUntil(START + 20 * HOUR);
  const times = [START, ...world.started.map(({ at }) => at)];
  assert.deepEqual(
    times.slice(1).map((time, index) => Math.round((time - times[index]) / HOUR)),
    [1, 2, 4, 8],
  );
});

test("a replaced login releases everything after the next commit", async () => {
  const world = createWorld({ quota: [[START, START + 100 * HOUR]], announce: true });
  await world.push(1);
  await world.push(2);
  await world.runUntil(START + 2 * HOUR);
  world.quota.length = 0;
  await world.push(3);
  await world.runUntil(START + 4 * HOUR);
  assert.deepEqual(
    [1, 2, 3].map((number) => world.statusOf(number).kind),
    Array(3).fill("reviewed"),
  );
  assert.equal(world.alarm(), undefined);
});

test("a result counts after its pull request is closed", async () => {
  const world = createWorld({ quota: [[START, START + 100 * HOUR]], announce: true });
  await world.push(1);
  await world.runUntil(START + 2 * HOUR);
  world.quota.length = 0;
  await world.push(2);
  world.close(2);
  await world.runUntil(START + 4 * HOUR);
  assert.equal(world.statusOf(1).kind, "reviewed");
});

test("a result from before the last refusal releases nothing", async () => {
  const world = createWorld({ quota: [[START + MINUTE, START + 5 * HOUR]], announce: true });
  await world.push(1);
  await world.runUntil(START + MINUTE);
  await world.push(2);
  await world.runUntil(START + 5 * HOUR);
  assert.deepEqual(world.started, []);
});

test("a review that began before the last refusal proves nothing when it ends", async () => {
  const world = createWorld({ quota: [[START + MINUTE, START + 5 * HOUR]], announce: true });
  await world.push(1, 30);
  await world.runUntil(START + 2 * MINUTE);
  await world.push(2);
  await world.runUntil(START + 5 * HOUR);
  assert.equal(world.statusOf(1).kind, "reviewed");
  assert.ok(world.statusOf(1).since > world.statusOf(2).limit.refusedAt);
  assert.deepEqual(world.started, []);
});

test("test-now starts one review before the reset, and only when asked", async () => {
  const world = createWorld({
    quota: [[START, START + 100 * HOUR]],
    announce: true,
    hourly: false,
    reviewMinutes: 3,
  });
  for (const number of [1, 2, 3]) {
    await world.push(number);
  }
  await world.runUntil(START + 2 * HOUR);
  await world.check();
  assert.deepEqual(world.started, []);
  await world.check({ testNow: true });
  assert.deepEqual(world.started, [{ at: START + 2 * HOUR, number: 1 }]);
  await world.runUntil(START + 3 * HOUR);
  assert.equal(world.started.length, 1);
  assert.equal(world.alarm().until, START + 100 * HOUR);

  world.quota.length = 0;
  await world.check({ testNow: true });
  await world.runUntil(START + 4 * HOUR);
  assert.deepEqual(
    [1, 2, 3].map((number) => world.statusOf(number).kind),
    Array(3).fill("reviewed"),
  );
});

test("a dead review starts again only when no other review runs", () => {
  const running = (number, minutesAgo) => ({
    number,
    sha: `sha${number}`,
    status: { kind: "running", since: START - minutesAgo * MINUTE },
  });
  const planFor = (items) => reconcile({ items, closedResults: [], now: START, settings });
  const beside = planFor([running(1, 65), running(2, 10)]);
  assert.deepEqual(beside.start, []);
  assert.equal(beside.setAlarm.until, START + 5 * MINUTE);
  const alone = planFor([running(1, 65)]);
  assert.deepEqual(
    alone.start.map(({ item }) => item.number),
    [1],
  );
});

test("a pull request from a fork is left out", () => {
  const node = (number, isCrossRepository) => ({
    number,
    headRefName: `${settings.branchPrefix}x`,
    isCrossRepository,
    commits: { nodes: [{ commit: { oid: "same", status: null } }] },
  });
  const items = toItems([node(1, false), node(2, true)], settings);
  assert.deepEqual(
    items.map((item) => item.number),
    [1],
  );
});

test("only a result of an own closed pull request counts", () => {
  const node = (state, minutes, rest) => ({
    headRefName: `${settings.branchPrefix}x`,
    isCrossRepository: false,
    commits: {
      nodes: [
        {
          commit: {
            status: state && {
              context: {
                state,
                description: `Reviewed, started ${new Date(START + minutes * MINUTE).toISOString().replace(".000", "")}`,
                createdAt: new Date(START + minutes * MINUTE).toISOString(),
              },
            },
          },
        },
      ],
    },
    ...rest,
  });
  const nodes = [
    node("SUCCESS", 1),
    node("SUCCESS", 2, { isCrossRepository: true }),
    node("SUCCESS", 3, { headRefName: "other" }),
    node("PENDING", 4),
    node("ERROR", 5),
    node(null, 6),
    { ...node(null, 7), commits: { nodes: [] } },
  ];
  assert.deepEqual(
    toResults(nodes, settings).map(({ startedAt }) => startedAt),
    [START + MINUTE],
  );
});

test("the alarm goes when nothing waits any more", async () => {
  const world = createWorld({ quota: [[START, START + 100 * HOUR]], announce: true });
  await world.push(1);
  await world.runUntil(START + 2 * HOUR);
  assert.notEqual(world.alarm(), undefined);
  world.quota.length = 0;
  await world.push(1);
  await world.runUntil(START + 4 * HOUR);
  assert.equal(world.alarm(), undefined);
});

test("a test review that dies is started again after the maximum", async () => {
  const world = createWorld({ quota: [[START, START + 5 * HOUR]], announce: true });
  await world.push(1);
  await world.push(2);
  world.crashes = 1;
  await world.runUntil(START + 6 * HOUR);
  assert.equal(world.statusOf(1).kind, "running");
  assert.equal(world.started.length, 1);
  await world.runUntil(START + 7 * HOUR);
  assert.deepEqual(
    [1, 2].map((number) => world.statusOf(number).kind),
    ["reviewed", "reviewed"],
  );
  assert.equal(world.alarm(), undefined);
});

test("a review that dies every time does not hold up the others", async () => {
  const world = createWorld({ quota: [[START, START + 5 * HOUR]], announce: true });
  await world.push(1);
  await world.push(2);
  world.alwaysDies = 1;
  await world.runUntil(START + 8 * HOUR);
  assert.equal(world.statusOf(2).kind, "reviewed");
});

test("a timer is set only when its environment waits as long as the settings say", async (t) => {
  const calls = [];
  let rules;
  t.mock.method(globalThis, "fetch", async (url, { method }) => {
    calls.push(`${method} ${url.split("/name/")[1]}`);
    return method === "GET"
      ? Response.json({ protection_rules: rules })
      : new Response(null, { status: 204 });
  });
  const hub = createHub({ settings, repository: "owner/name" });
  const [timer] = settings.timers;
  for (rules of [[], [{ type: "wait_timer", wait_timer: timer.minutes - 1 }]]) {
    await assert.rejects(hub.setAlarm({ until: START, timer }), /the settings say/u);
  }
  const read = `GET environments/${timer.environment}`;
  assert.deepEqual(calls, [read, read]);
  rules = [{ type: "wait_timer", wait_timer: timer.minutes }];
  await hub.setAlarm({ until: START, timer });
  assert.deepEqual(calls.slice(2), [
    read,
    `POST actions/workflows/${settings.workflows.wait}/dispatches`,
  ]);
});

test("a timer that cannot be set leaves every status as it is", async () => {
  const world = createWorld({ quota: [[START, START + 5 * HOUR]], announce: true, hourly: false });
  await world.push(1);
  await world.runUntil(START + 5 * HOUR);
  world.timersBroken = true;
  await assert.rejects(world.check(), /no timer/u);
  assert.equal(world.statusOf(1).kind, "waiting");
});

test("a lost alarm is set again by a check", async () => {
  const world = createWorld({ quota: [[START, START + 5 * HOUR]], announce: true });
  await world.push(1);
  await world.runUntil(START + HOUR);
  world.loseAlarm();
  await world.runUntil(START + 2 * HOUR);
  assert.equal(world.alarm().until, START + 5 * HOUR);
});

test("a changed setting changes the behavior without a change of code", async () => {
  const raw = JSON.parse(readFileSync("prototypes/quota-wait/settings.json", "utf8"));
  const changed = readSettings({ ...raw, unknownResetWaitMinutes: [30], timerMinutes: [10] });
  const world = createWorld({ quota: [[START, START + 20 * MINUTE]], changed });
  await world.push(1);
  await world.runUntil(START + 40 * MINUTE);
  const last = world.attempts.at(-1).at - START;
  assert.ok(last >= 30 * MINUTE && last < 38 * MINUTE);
  assert.equal(world.statusOf(1).kind, "reviewed");
});

test("the workflow listens to the branches that the settings name", () => {
  const workflow = readFileSync(`.github/workflows/${settings.workflows.review}`, "utf8");
  assert.ok(workflow.includes(`startsWith(github.head_ref, '${settings.branchPrefix}')`));
});

test("only the check may start a workflow, and one check runs at a time", () => {
  const read = (name) => readFileSync(`.github/workflows/${name}`, "utf8");
  assert.doesNotMatch(read(settings.workflows.review), /actions: write/u);
  const wait = read(settings.workflows.wait);
  assert.match(
    wait,
    /group: quota-check-reconcile\n\s+cancel-in-progress: false\n\s+queue: max\n/u,
  );
  assert.match(wait, /test-now:\n.*\n\s+type: boolean\n\s+default: false\n/u);
  assert.match(wait, /TEST_NOW: \$\{\{ inputs\['test-now'\] \}\}/u);
  assert.match(
    wait,
    /cli\.mjs reconcile\n\s+- name: Start the reviews\n(?:\s{8}.*\n)+\s+run: .*cli\.mjs start\n/u,
  );
  assert.doesNotMatch(wait, /schedule:|proven-at/u);
});

async function playRandomDay(random) {
  const limitEnd = START + (1 + random(120)) * HOUR;
  const world = createWorld({
    quota: [[START, limitEnd]],
    announce: random(2) === 0,
    reviewMinutes: random(8),
  });
  const actions = [
    ...Array(8).fill((number) => world.push(number, random(2) * random(20))),
    (number) => world.close(number),
    () => world.loseAlarm(),
    () => {
      world.crashes = 1;
    },
  ];
  let time = START;
  for (let step = 0; step < 12; step += 1) {
    time += random(300) * MINUTE;
    await world.runUntil(time);
    const number = 1 + random(4);
    await actions[random(actions.length)](number);
  }
  await world.runUntil(time + 150 * HOUR);
  return world;
}

function commitTriedTooEarly({ at, byCommit, limit, refused }) {
  return byCommit && refused && at !== limit?.refusedAt && at < limit?.refusedAt + HOUR;
}

test("the rules hold for random sequences", async () => {
  for (let seed = 1; seed <= 2000; seed += 1) {
    const world = await playRandomDay(randomFrom(seed));
    const kinds = [1, 2, 3, 4].map((number) => world.statusOf(number).kind);
    const label = `seed ${seed}`;
    assert.ok(
      kinds.every((kind) => kind === "reviewed" || kind === "none"),
      `${label}: ${kinds}`,
    );
    assert.equal(world.alarm(), undefined, label);
    assert.deepEqual(world.startedTooEarly, [], label);
    assert.deepEqual(world.startedTwice, [], label);
    assert.deepEqual(world.attempts.filter(commitTriedTooEarly), [], label);
  }
});
