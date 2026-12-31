const SECOND = 1000;
const secondBefore = (ms) => Math.floor(ms / SECOND) * SECOND;
const secondAfter = (ms) => Math.ceil(ms / SECOND) * SECOND;
const entryOrLast = (values, index) => values[Math.min(index, values.length - 1)];

export function newestLimit(statuses) {
  return statuses
    .map((status) => status.limit)
    .filter(Boolean)
    .reduce((a, b) => (a && a.refusedAt >= b.refusedAt ? a : b), undefined);
}

export function limitAfterRefusal({ resetsAt, limit, now, settings }) {
  const refusedAt = secondBefore(now);
  const stillWaiting = limit !== undefined && limit.until > now;
  const refusals = stillWaiting ? limit.refusals : (limit?.refusals ?? 0) + 1;
  if (resetsAt !== undefined && resetsAt > now) {
    return { until: secondAfter(resetsAt) + settings.afterResetMs, refusals, refusedAt };
  }
  if (stillWaiting) {
    return { until: limit.until, refusals, refusedAt };
  }
  const wait = entryOrLast(settings.unknownResetWaitMs, refusals - 1);
  return { until: refusedAt + wait, refusals, refusedAt };
}

export function mayCommitStartReview({ limit, now, settings }) {
  if (limit === undefined) {
    return true;
  }
  return limit.until > now && now - limit.refusedAt >= settings.betweenCommitAttemptsMs;
}

export function chooseTimer({ until, now, settings }) {
  const { timers } = settings;
  return timers.find((timer) => timer.ms <= until - now) ?? timers.at(-1);
}

export function nextLook({ since, now, settings }) {
  const waitOf = (look) => entryOrLast(settings.recheckMs, look);
  let look = 0;
  for (let lookAt = since + waitOf(0); lookAt <= now; lookAt += waitOf(look)) {
    look += 1;
  }
  return Math.min(now + waitOf(look), since + settings.recheckMaxMs);
}

function personMustKnow({ limit, settings }) {
  return (
    limit.refusals === settings.tellPerson.refusalsInARow ||
    limit.until - limit.refusedAt > settings.tellPersonWaitMs
  );
}

const sameLimit = (a, b) =>
  a.until === b.until && a.refusals === b.refusals && a.refusedAt === b.refusedAt;

const diedAt = ({ status }) => (status.kind === "running" ? status.since : 0);

function planStarts({ waiting, running, limit, results, testNow, now, settings }) {
  const proven =
    limit === undefined || results.some((result) => result.startedAt > limit.refusedAt);
  if (proven) {
    const free = Math.max(0, settings.reviewsAtOnce - running.length);
    const mayStart = waiting.filter(
      (item) => item.status.kind === "waiting" || running.length === 0,
    );
    return mayStart.slice(0, free).map((item) => ({ item }));
  }
  const mayTest = running.length === 0 && (testNow || limit.until <= now);
  return mayTest ? waiting.slice(0, 1).map((item) => ({ item, limit })) : [];
}

function nextCheckAt({ waiting, running, start, limit, now, settings }) {
  const startTimes = [...running.map((item) => item.status.since), ...start.map(() => now)];
  if (startTimes.length > 0) {
    return Math.min(...startTimes.map((since) => nextLook({ since, now, settings })));
  }
  return waiting.length > 0 ? limit.until : undefined;
}

export function reconcile({
  items,
  closedResults,
  alarmUntil,
  wokenUntil,
  testNow,
  now,
  settings,
}) {
  const isRunning = (item) =>
    item.status.kind === "running" && now - item.status.since < settings.recheckMaxMs;
  const running = items.filter(isRunning);
  const waiting = items
    .filter(
      (item) =>
        item.status.kind === "waiting" || (item.status.kind === "running" && !isRunning(item)),
    )
    .toSorted((a, b) => diedAt(a) - diedAt(b) || a.number - b.number);
  const limit = newestLimit(items.map((item) => item.status));

  const results = [...closedResults, ...items.map((item) => item.status)].filter(
    (status) => status.kind === "reviewed",
  );

  const start = planStarts({ waiting, running, limit, results, testNow, now, settings });
  const until = nextCheckAt({ waiting, running, start, limit, now, settings });
  const quotaWait = until !== undefined && running.length + start.length === 0;
  const alarmFits = quotaWait ? alarmUntil === until : alarmUntil <= until;
  const setAlarm =
    until === undefined || alarmFits
      ? undefined
      : { until, timer: chooseTimer({ until, now, settings }) };

  return {
    start,
    update: waiting
      .filter(
        (item) =>
          !start.some((entry) => entry.item === item) &&
          item.status.limit !== undefined &&
          !sameLimit(item.status.limit, limit),
      )
      .map((item) => ({ item, limit })),
    setAlarm,
    cancelAlarm: until === undefined && alarmUntil !== undefined,
    tellPerson:
      quotaWait &&
      setAlarm !== undefined &&
      until !== wokenUntil &&
      personMustKnow({ limit, settings }),
  };
}
