const wholeSecond = (ms) => Math.floor(ms / 1000) * 1000;

export function newestLimit(statuses) {
  return statuses
    .map((status) => status.limit)
    .filter(Boolean)
    .reduce((a, b) => (a && a.refusedAt >= b.refusedAt ? a : b), undefined);
}

export function limitAfterRefusal({ resetsAt, limit, now, settings }) {
  const refusedAt = wholeSecond(now);
  const stillWaiting = limit !== undefined && limit.until > now;
  const refusals = stillWaiting ? limit.refusals : (limit?.refusals ?? 0) + 1;
  if (resetsAt !== undefined && resetsAt > now) {
    return { until: wholeSecond(resetsAt) + settings.afterResetMs, refusals, refusedAt };
  }
  if (stillWaiting) {
    return { until: limit.until, refusals, refusedAt };
  }
  const waits = settings.unknownResetWaitMs;
  return {
    until: refusedAt + waits[Math.min(refusals, waits.length) - 1],
    refusals,
    refusedAt,
  };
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

function personMustKnow({ limit, settings }) {
  return (
    limit.refusals === settings.tellPerson.refusalsInARow ||
    limit.until - limit.refusedAt > settings.tellPersonWaitMs
  );
}

const sameLimit = (a, b) =>
  a.until === b.until && a.refusals === b.refusals && a.refusedAt === b.refusedAt;

export function reconcile({ items, alarmUntil, wokenUntil, provenAt, now, settings }) {
  const isRunning = (item) =>
    item.status.kind === "running" && now - item.status.since < settings.reviewTimeoutMs;
  const running = items.filter(isRunning);
  const waiting = items
    .filter(
      (item) =>
        item.status.kind === "waiting" || (item.status.kind === "running" && !isRunning(item)),
    )
    .toSorted((a, b) => a.number - b.number);
  const nothing = { start: [], update: [], cancelAlarm: false };
  if (waiting.length === 0) {
    return { ...nothing, cancelAlarm: alarmUntil !== undefined && running.length === 0 };
  }

  const limit = newestLimit(items.map((item) => item.status));
  if (limit === undefined || (provenAt !== undefined && provenAt > limit.refusedAt)) {
    const free = Math.max(0, settings.reviewsAtOnce - running.length);
    return {
      ...nothing,
      start: waiting.slice(0, free).map((item) => ({ item })),
      cancelAlarm: alarmUntil !== undefined,
    };
  }

  const update = waiting
    .filter((item) => item.status.kind === "waiting" && !sameLimit(item.status.limit, limit))
    .map((item) => ({ item, limit }));
  if (limit.until > now) {
    if (alarmUntil === limit.until) {
      return { ...nothing, update };
    }
    return {
      ...nothing,
      update,
      setAlarm: { until: limit.until, timer: chooseTimer({ until: limit.until, now, settings }) },
      tellPerson: limit.until !== wokenUntil && personMustKnow({ limit, settings }),
    };
  }
  const start = running.length === 0 ? [{ item: waiting[0], limit }] : [];
  return { ...nothing, update: update.filter(({ item }) => item !== start[0]?.item), start };
}
