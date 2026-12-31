import { limitAfterRefusal, mayCommitStartReview, newestLimit, reconcile } from "./decide.mjs";

export async function runReconcile({ hub, settings, wokenUntil, testNow }) {
  const [items, closedResults, alarm] = await Promise.all([
    hub.readPullRequests(),
    hub.readClosedResults(),
    hub.readAlarm(),
  ]);
  const plan = reconcile({
    items,
    closedResults,
    alarmUntil: alarm?.until,
    wokenUntil,
    testNow,
    now: hub.now(),
    settings,
  });
  if (plan.setAlarm) {
    await hub.setAlarm(plan.setAlarm);
  }
  for (const { item, limit } of plan.update) {
    await hub.setStatus(item.sha, { kind: "waiting", limit });
  }
  for (const { item, limit } of plan.start) {
    await hub.setStatus(item.sha, { kind: "running", limit });
  }
  if (plan.cancelAlarm) {
    await hub.cancelAlarm(alarm);
  }
  if (plan.tellPerson) {
    await hub.tellPerson(plan.setAlarm.until);
  }
  return plan;
}

export async function runStarts({ hub, numbers }) {
  for (const number of numbers) {
    await hub.startReview(number);
  }
}

async function limitForCommit({ hub, items, previousSha }) {
  const previous = previousSha ? [await hub.readStatus(previousSha)] : [];
  return newestLimit([...items.map((item) => item.status), ...previous]);
}

async function startByCommit({ hub, settings, items, item, previousSha }) {
  const limit = await limitForCommit({ hub, items, previousSha });
  if (!mayCommitStartReview({ limit, now: hub.now(), settings })) {
    await hub.setStatus(item.sha, { kind: "waiting", limit });
    return { limit, waits: true };
  }
  await hub.setStatus(item.sha, { kind: "running", limit });
  return { limit, waits: false };
}

export async function runReview({ hub, reviewer, settings, number, byCommit, previousSha }) {
  const startedAt = hub.now();
  const items = await hub.readPullRequests();
  const item = items.find((entry) => entry.number === number);
  if (item === undefined) {
    return "no open pull request";
  }

  const { limit, waits } = byCommit
    ? await startByCommit({ hub, settings, items, item, previousSha })
    : { limit: item.status.limit, waits: false };
  if (waits) {
    return "waits";
  }

  let answer;
  try {
    answer = await reviewer.review(item);
  } catch (error) {
    await hub.setStatus(item.sha, { kind: "failed" });
    throw error;
  }
  if (answer.refused) {
    const next = limitAfterRefusal({ resetsAt: answer.resetsAt, limit, now: hub.now(), settings });
    await hub.setStatus(item.sha, { kind: "waiting", limit: next });
    return "refused";
  }
  await hub.setStatus(item.sha, { kind: "reviewed", startedAt });
  return "reviewed";
}
