import assert from "node:assert/strict";
import { test } from "node:test";

test("fails only in the merge queue", () => {
  assert.notEqual(process.env.GITHUB_EVENT_NAME, "merge_group");
});
