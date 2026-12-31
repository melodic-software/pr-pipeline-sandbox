import { readFileSync } from "node:fs";

const MINUTE = 60_000;

function requirePositive(name, values) {
  if (values.length === 0 || !values.every((value) => Number.isInteger(value) && value > 0)) {
    throw new Error(`settings.json: ${name} needs whole numbers above 0`);
  }
}

export function readSettings(raw) {
  requirePositive("timerMinutes", raw.timerMinutes);
  requirePositive("unknownResetWaitMinutes", raw.unknownResetWaitMinutes);
  requirePositive("the limits", [
    raw.minutesAfterReset,
    raw.minutesBetweenCommitAttempts,
    raw.reviewsAtOnce,
    raw.reviewTimeoutMinutes,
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
    reviewTimeoutMs: raw.reviewTimeoutMinutes * MINUTE,
    tellPersonWaitMs: raw.tellPerson.waitMinutes * MINUTE,
  };
}

export const settings = readSettings(
  JSON.parse(readFileSync(new URL("settings.json", import.meta.url), "utf8")),
);
