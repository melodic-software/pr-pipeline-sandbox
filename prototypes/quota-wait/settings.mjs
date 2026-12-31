import { readFileSync } from "node:fs";

const MINUTE = 60_000;

function requireWhole(name, values, least = 1) {
  if (values.length === 0 || !values.every((value) => Number.isInteger(value) && value >= least)) {
    throw new Error(`settings.json: ${name} needs whole numbers of at least ${least}`);
  }
}

export function readSettings(raw) {
  requireWhole("timerMinutes", raw.timerMinutes);
  requireWhole("unknownResetWaitMinutes", raw.unknownResetWaitMinutes);
  requireWhole("recheckMinutes", raw.recheckMinutes);
  requireWhole("minutesAfterReset", [raw.minutesAfterReset], 0);
  requireWhole("the limits", [
    raw.minutesBetweenCommitAttempts,
    raw.reviewsAtOnce,
    raw.recheckMaxMinutes,
    raw.tellPerson.refusalsInARow,
    raw.tellPerson.waitMinutes,
  ]);
  if (raw.reviewer[raw.reviewer.use] === undefined) {
    throw new Error(`settings.json: reviewer "${raw.reviewer.use}" has no settings`);
  }
  return {
    ...raw,
    timers: raw.timerMinutes
      .toSorted((a, b) => b - a)
      .map((minutes) => ({
        environment: `${raw.timerEnvironmentPrefix}${minutes}`,
        minutes,
        ms: minutes * MINUTE,
      })),
    afterResetMs: raw.minutesAfterReset * MINUTE,
    unknownResetWaitMs: raw.unknownResetWaitMinutes.map((minutes) => minutes * MINUTE),
    betweenCommitAttemptsMs: raw.minutesBetweenCommitAttempts * MINUTE,
    recheckMs: raw.recheckMinutes.map((minutes) => minutes * MINUTE),
    recheckMaxMs: raw.recheckMaxMinutes * MINUTE,
    tellPersonWaitMs: raw.tellPerson.waitMinutes * MINUTE,
  };
}

export const settings = readSettings(
  JSON.parse(readFileSync(new URL("settings.json", import.meta.url), "utf8")),
);
