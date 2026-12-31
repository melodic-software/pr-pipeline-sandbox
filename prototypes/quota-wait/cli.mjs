import { appendFileSync } from "node:fs";

import { createHub } from "./github.mjs";
import { reviewers } from "./reviewers.mjs";
import { runReconcile, runReview, runStarts } from "./run.mjs";
import { settings } from "./settings.mjs";

const { env } = process;
const optional = (value, read) => (value ? read(value) : undefined);

const hub = createHub({
  settings,
  repository: env.GITHUB_REPOSITORY,
  token: env.GH_TOKEN,
  runId: Number(env.GITHUB_RUN_ID),
  serverUrl: env.GITHUB_SERVER_URL,
});

const commands = {
  review: () =>
    runReview({
      hub,
      settings,
      reviewer: reviewers[settings.reviewer.use]({
        hub,
        ...settings.reviewer[settings.reviewer.use],
      }),
      number: Number(env.PULL_REQUEST),
      byCommit: env.GITHUB_EVENT_NAME === "pull_request",
      previousSha: env.PREVIOUS_SHA,
    }),
  reconcile: async () => {
    const plan = await runReconcile({
      hub,
      settings,
      wokenUntil: optional(env.WOKEN_UNTIL, Date.parse),
      testNow: env.TEST_NOW === "true",
    });
    const numbers = plan.start.map(({ item }) => item.number);
    appendFileSync(env.GITHUB_OUTPUT, `pull-requests=${JSON.stringify(numbers)}\n`);
    return plan;
  },
  start: async () => {
    const numbers = JSON.parse(env.PULL_REQUESTS);
    await runStarts({ hub, numbers });
    return { started: numbers };
  },
};

process.stdout.write(`${JSON.stringify(await commands[process.argv[2]](), undefined, 2)}\n`);
