import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { setTimeout as wait } from "node:timers/promises";

const isOwnGroup =
  process.env.GITHUB_EVENT_NAME === "merge_group" &&
  !existsSync(new URL("queue-second.test.mjs", import.meta.url));

test("the first pull request of the queue test never lands", async () => {
  if (isOwnGroup) await wait(210_000);
  assert.equal(isOwnGroup, false);
});
