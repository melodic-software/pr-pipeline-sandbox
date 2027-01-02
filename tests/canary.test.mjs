import assert from "node:assert/strict";
import { test } from "node:test";

import { missingChecks } from "pr-pipeline-sandbox";

const SINGLE = "single";
const SPLIT = "split";
const REQUIRED = [SINGLE, SPLIT];

test("every check is missing before the first pass", () => {
  assert.deepEqual(missingChecks(REQUIRED, []), REQUIRED);
});

test("the second check can pass before the first", () => {
  assert.deepEqual(missingChecks(REQUIRED, [SPLIT]), [SINGLE]);
});

test("a repeated pass cannot replace a missing check", () => {
  assert.deepEqual(missingChecks(REQUIRED, [SINGLE, SINGLE]), [SPLIT]);
});

test("a check that is required twice is reported once", () => {
  assert.deepEqual(missingChecks([SINGLE, SPLIT, SINGLE], []), REQUIRED);
});

test("nothing is missing once both checks pass", () => {
  assert.deepEqual(missingChecks(REQUIRED, [SPLIT, SINGLE]), []);
});

test("missing checks keep the order of the required checks", () => {
  const required = ["test", "build", "lint", "deploy"];
  assert.deepEqual(missingChecks(required, ["lint"]), ["test", "build", "deploy"]);
});

test("nothing is missing when no check is required", () => {
  assert.deepEqual(missingChecks([], []), []);
  assert.deepEqual(missingChecks([], [SINGLE, SPLIT]), []);
});
