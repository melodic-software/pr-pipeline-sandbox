import { execFileSync } from "node:child_process";
import { pbkdf2Sync } from "node:crypto";
import { readFileSync } from "node:fs";

const millions = { 1: 10, 2: 14, 3: 18, 4: 22, 5: 26 };
const id = process.argv[2];
if (!(id in millions)) throw new Error(`unknown check: ${id}`);

const files = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" })
  .split("\0")
  .filter(Boolean);
pbkdf2Sync(
  Buffer.concat(files.map((file) => readFileSync(file))),
  id,
  millions[id] * 1e6,
  64,
  "sha512",
);

if (process.env.FAIL_CHECK === id) {
  process.stdout.write(`::error title=finding-${id}::check ${id} failed on purpose\n`);
  process.exit(1);
}
process.stdout.write(`::notice title=finding-${id}::check ${id} read ${files.length} files\n`);
