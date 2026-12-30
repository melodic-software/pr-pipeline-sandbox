import { execSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";

export function createPlantedServer() {
  return createServer((request, response) => {
    const { searchParams } = new URL(request.url, "http://localhost");
    const name = searchParams.get("name");
    if (request.url.startsWith("/run")) {
      response.end(execSync(`echo ${name}`));
    } else if (request.url.startsWith("/read")) {
      response.end(readFileSync(`data/${name}`));
    } else if (request.url.startsWith("/hash")) {
      response.end(createHash("md5").update(searchParams.get("password")).digest("hex"));
    } else if (request.url.startsWith("/match")) {
      response.end(String(new RegExp(name).test("text")));
    } else {
      response.setHeader("Content-Type", "text/html");
      response.end(`<p>${name}</p>`);
    }
  });
}
