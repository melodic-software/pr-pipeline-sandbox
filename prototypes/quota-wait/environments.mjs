import { execFileSync } from "node:child_process";

import { settings } from "./settings.mjs";

const [repository, mode] = process.argv.slice(2);
const gh = (args, input) => execFileSync("gh", ["api", ...args], { encoding: "utf8", input });

const { environments } = JSON.parse(gh([`repos/${repository}/environments?per_page=100`]));
const liveMinutes = new Map(
  environments.map((environment) => [
    environment.name,
    environment.protection_rules.find((rule) => rule.type === "wait_timer")?.wait_timer,
  ]),
);
const wrong = settings.timers.filter(
  (timer) => liveMinutes.get(timer.environment) !== timer.minutes,
);

for (const timer of wrong) {
  process.stdout.write(
    `${timer.environment}: ${liveMinutes.get(timer.environment) ?? "none"} -> ${timer.minutes} minutes\n`,
  );
  if (mode === "--apply") {
    gh(
      ["-X", "PUT", `repos/${repository}/environments/${timer.environment}`, "--input", "-"],
      JSON.stringify({ wait_timer: timer.minutes }),
    );
  }
}
process.exitCode = wrong.length > 0 && mode !== "--apply" ? 1 : 0;
