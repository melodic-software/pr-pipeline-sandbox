import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import {
  chooseTimer,
  limitAfterRefusal,
  newestLimit,
  reconcile,
} from "../prototypes/quota-wait/decide.mjs";
import { toItems } from "../prototypes/quota-wait/github.mjs";
import { runReconcile, runReview } from "../prototypes/quota-wait/run.mjs";
import { readSettings, settings } from "../prototypes/quota-wait/settings.mjs";
import { formatStatus, parseStatus } from "../prototypes/quota-wait/status.mjs";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const START = Date.parse("2026-12-06T15:00:00Z");

function randomFrom(seed) {
  let state = seed;
  return (below) => {
    state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;
    return state % below;
  };
}

class Crash extends Error {}

function createWorld({ quota, announce, timers = settings }) {
  let now = START;
  let shaCount = 0;
  let queue = [];
  const world = {
    attempts: [],
    alarms: 0,
    machineRuns: 0,
    crashes: 0,
    mostRunning: 0,
    told: [],
    quota,
  };
  const pulls = new Map();
  const statuses = new Map();
  let alarm;

  const at = (time, run) => queue.push({ time, run });

  const hub = {
    now: () => now,
    readPullRequests: async () =>
      [...pulls].map(([number, sha]) => ({
        number,
        sha,
        status: parseStatus(statuses.get(sha)),
      })),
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
      at(now, () => review({ number }));
    },
    startReconcile: async ({ provenAt }) => at(now, () => check({ provenAt })),
    setAlarm: async ({ until, timer }) => {
      const mine = { until };
      alarm = mine;
      world.alarms += 1;
      at(now + timer.ms, async () => {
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
    world.machineRuns += 1;
    await runReconcile({ hub, settings: timers, ...options });
  }

  async function review(options) {
    const reviewer = {
      review: async (item) => {
        if (world.crashes > 0) {
          world.crashes -= 1;
          throw new Crash();
        }
        const open = world.quota.find(([from, to]) => now >= from && now < to);
        world.attempts.push({
          at: now,
          number: item.number,
          refused: Boolean(open),
          byCommit: options.byCommit === true,
          limit: newestLimit([...pulls.values()].map((sha) => parseStatus(statuses.get(sha)))),
        });
        return open
          ? { refused: true, resetsAt: announce ? open[1] : undefined }
          : { refused: false };
      },
    };
    const died = {
      ...hub,
      setStatus: ignoreAfterCrash(hub.setStatus),
      startReconcile: ignoreAfterCrash(hub.startReconcile),
    };
    let crashed = false;
    function ignoreAfterCrash(run) {
      return async (...parameters) => (crashed ? undefined : run(...parameters));
    }
    const watched = {
      review: (item) =>
        reviewer.review(item).catch((error) => {
          crashed = true;
          throw error;
        }),
    };
    await runReview({ hub: died, reviewer: watched, settings: timers, ...options }).catch(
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
    push(number) {
      const previousSha = pulls.get(number);
      shaCount += 1;
      pulls.set(number, `sha${shaCount}`);
      return review({ number, byCommit: true, previousSha });
    },
    close: (number) => pulls.delete(number),
    check,
    async runUntil(end) {
      for (;;) {
        queue = queue.toSorted((a, b) => a.time - b.time);
        if (queue.length === 0 || queue[0].time > end) {
          break;
        }
        const next = queue.shift();
        now = Math.max(now, next.time);
        await next.run();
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
    [113, 5, 1.5, 0.1].map((hours) => minutesFor(hours * HOUR)),
    [1440, 240, 60, 15],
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

test("without a limit no alarm and no check runs", async () => {
  const world = createWorld({ quota: [], announce: true });
  await world.push(1);
  await world.push(2);
  await world.runUntil(START + 24 * HOUR);
  assert.equal(world.attempts.length, 2);
  assert.equal(world.alarms + world.machineRuns, 0);
});

test("the outage of December 6: one test after the reset, then the rest", async () => {
  const reset = Date.parse("2026-12-11T08:00:00Z");
  const world = createWorld({ quota: [[START, reset]], announce: true });
  for (const number of [1, 2, 3, 4, 5]) {
    await world.push(number);
    await world.runUntil(START + number * MINUTE);
  }
  const before = world.attempts.length;
  await world.runUntil(reset);
  assert.equal(world.attempts.length, before);
  assert.equal(world.statusOf(3).kind, "waiting");
  await world.runUntil(reset + HOUR);
  const after = world.attempts.slice(before);
  assert.deepEqual(
    after.map((attempt) => attempt.number),
    [1, 2, 3, 4, 5],
  );
  assert.ok(after[0].at - reset <= 20 * MINUTE);
  assert.ok(world.machineRuns <= 25, `${world.machineRuns} checks`);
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
  assert.equal(world.attempts.length, 2);
  assert.equal(world.statusOf(2).limit.until, START + 10 * HOUR + MINUTE);
  await world.runUntil(START + 11 * HOUR);
  assert.equal(world.statusOf(1).kind, "reviewed");
  assert.equal(world.statusOf(2).kind, "reviewed");
});

test("a replaced login releases everything with the next commit", async () => {
  const world = createWorld({ quota: [[START, START + 100 * HOUR]], announce: true });
  await world.push(1);
  await world.push(2);
  await world.runUntil(START + 2 * HOUR);
  world.quota.length = 0;
  await world.push(3);
  await world.runUntil(START + 3 * HOUR);
  assert.deepEqual(
    [1, 2, 3].map((number) => world.statusOf(number).kind),
    Array(3).fill("reviewed"),
  );
  assert.equal(world.alarm(), undefined);
});

test("a dead review waits for its turn while other reviews run", () => {
  const running = (number, minutesAgo) => ({
    number,
    sha: `sha${number}`,
    status: { kind: "running", since: START - minutesAgo * MINUTE },
  });
  const plan = reconcile({
    items: [running(1, 45), running(2, 10), running(3, 5)],
    now: START,
    settings,
  });
  assert.deepEqual(plan.start, []);
  assert.equal(plan.setAlarm.until, START + 20 * MINUTE);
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

test("the alarm goes when nothing waits any more", async () => {
  const world = createWorld({ quota: [[START, START + 100 * HOUR]], announce: true });
  await world.push(1);
  await world.runUntil(START + 2 * HOUR);
  assert.notEqual(world.alarm(), undefined);
  world.quota.length = 0;
  await world.push(1);
  await world.runUntil(START + 3 * HOUR);
  assert.equal(world.alarm(), undefined);
});

test("a test review that dies is started again after its timeout", async () => {
  const world = createWorld({ quota: [[START, START + 5 * HOUR]], announce: true });
  await world.push(1);
  await world.push(2);
  world.crashes = 1;
  await world.runUntil(START + 5 * HOUR + 30 * MINUTE);
  assert.equal(world.statusOf(1).kind, "running");
  await world.runUntil(START + 7 * HOUR);
  assert.deepEqual(
    [1, 2].map((number) => world.statusOf(number).kind),
    ["reviewed", "reviewed"],
  );
  assert.equal(world.alarm(), undefined);
});

test("a lost alarm is set again by a check", async () => {
  const world = createWorld({ quota: [[START, START + 5 * HOUR]], announce: true });
  await world.push(1);
  await world.runUntil(START + HOUR);
  world.loseAlarm();
  await world.check({});
  assert.equal(world.alarm().until, START + 5 * HOUR + MINUTE);
});

test("a changed setting changes the behavior without a change of code", async () => {
  const raw = JSON.parse(readFileSync("prototypes/quota-wait/settings.json", "utf8"));
  const changed = readSettings({ ...raw, unknownResetWaitMinutes: [30], timerMinutes: [10] });
  const world = createWorld({ quota: [[START, START + 20 * MINUTE]], timers: changed });
  await world.push(1);
  await world.runUntil(START + 40 * MINUTE);
  assert.equal(world.attempts.at(-1).at, START + 30 * MINUTE);
  assert.equal(world.statusOf(1).kind, "reviewed");
});

test("the workflow listens to the branches that the settings name", () => {
  const workflow = readFileSync(`.github/workflows/${settings.workflows.review}`, "utf8");
  assert.ok(workflow.includes(`startsWith(github.head_ref, '${settings.branchPrefix}')`));
});

async function playRandomDay(random) {
  const limitEnd = START + (1 + random(120)) * HOUR;
  const world = createWorld({ quota: [[START, limitEnd]], announce: random(2) === 0 });
  const actions = [
    ...Array(8).fill((number) => world.push(number)),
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
  for (let hour = 0; hour < 150; hour += 1) {
    time += HOUR;
    await world.runUntil(time);
    await world.check({});
  }
  await world.runUntil(time + HOUR);
  return world;
}

function startedTooEarly({ at, byCommit, limit, refused }) {
  const startedTogether = at === limit?.refusedAt;
  if (!refused || limit === undefined || startedTogether) {
    return false;
  }
  return at < (byCommit ? limit.refusedAt + HOUR : limit.until);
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
    assert.deepEqual(world.attempts.filter(startedTooEarly), [], label);
  }
});
