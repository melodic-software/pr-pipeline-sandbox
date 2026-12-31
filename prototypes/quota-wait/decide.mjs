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

function planStarts({ waiting, running, limit, provenAt, now, settings }) {
  const proven = limit === undefined || (provenAt !== undefined && provenAt > limit.refusedAt);
  if (proven) {
    const free = Math.max(0, settings.reviewsAtOnce - running.length);
    return waiting.slice(0, free).map((item) => ({ item }));
  }
  const mayTest = limit.until <= now && running.length === 0;
  return mayTest ? waiting.slice(0, 1).map((item) => ({ item, limit })) : [];
}

function nextCheckAt({ waiting, running, start, limit, now, settings }) {
  if (start.length === 0 && waiting.length > 0 && limit?.until > now) {
    return limit.until;
  }
  const since = [...running.map((item) => item.status.since), ...start.map(() => now)];
  return since.length > 0 ? Math.min(...since) + settings.reviewTimeoutMs : undefined;
}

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
  const limit = newestLimit(items.map((item) => item.status));

  const start = planStarts({ waiting, running, limit, provenAt, now, settings });
  const until = nextCheckAt({ waiting, running, start, limit, now, settings });
  const quotaWait = until !== undefined && until === limit?.until;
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
