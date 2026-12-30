import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import { createServer } from "node:http";
import test from "node:test";

import { createPlantedServer } from "../src/planted-server.mjs";

const createHelper = () =>
  createServer((request, response) => {
    const name = new URL(request.url, "http://localhost").searchParams.get("name");
    response.end(execSync(`echo ${name}`));
  });

test("the planted servers start and stop", async () => {
  for (const server of [createPlantedServer(), createHelper()]) {
    await new Promise((started) => server.listen(0, "127.0.0.1", started));
    assert.ok(server.listening);
    await new Promise((stopped) => server.close(stopped));
  }
});
