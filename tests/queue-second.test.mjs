import assert from "node:assert/strict";
import { test } from "node:test";

import { missingChecks } from "pr-pipeline-sandbox";

test("a passed check that is not required is ignored", () => {
  assert.deepEqual(missingChecks(["single"], ["single", "split"]), []);
});
