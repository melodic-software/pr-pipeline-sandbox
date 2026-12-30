import assert from "node:assert/strict";
import { test } from "node:test";

import { passedChecks } from "pr-pipeline-sandbox";

test("only the required checks that passed are returned", () => {
  assert.deepEqual(passedChecks(["single", "split"], ["split", "other"]), ["split"]);
});
