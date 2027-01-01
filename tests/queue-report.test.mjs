import assert from "node:assert/strict";
import { test } from "node:test";

import { median, report, summarize, toTable, waitMinutes } from "../src/queue-report.mjs";

const run = (workflow, minutes, conclusion = "success") => ({
  workflow,
  conclusion,
  queuedAt: "2027-01-01T00:00:00Z",
  startedAt: new Date(Date.parse("2027-01-01T00:00:00Z") + minutes * 60_000).toISOString(),
});

test("the wait is counted in minutes", () => {
  assert.equal(waitMinutes(run("Checks", 7)), 7);
});

test("the median is the middle value", () => {
  assert.equal(median([9, 1, 5]), 5);
});

test("each workflow gets one row", () => {
  const rows = summarize([run("Checks", 1), run("Checks", 3, "failure"), run("Review", 2)]);
  assert.deepEqual(
    rows.map(({ workflow, runs, failureRate }) => [workflow, runs, failureRate]),
    [
      ["Checks", 2, 0.5],
      ["Review", 1, 0],
    ],
  );
});

test("the table has a head and one line for each row", () => {
  assert.equal(toTable(summarize([run("Checks", 1)])).split("\n").length, 3);
});

test("a report needs a history file", () => {
  assert.throws(() => report("owner/name", "/does/not/exist.json"));
});
