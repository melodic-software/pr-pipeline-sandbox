import { createHub } from "./github.mjs";
import { reviewers } from "./reviewers.mjs";
import { runReconcile, runReview } from "./run.mjs";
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
      number: optional(env.PULL_REQUEST, Number),
      branch: env.BRANCH,
      previousSha: /^0*$/u.test(env.PREVIOUS_SHA ?? "") ? undefined : env.PREVIOUS_SHA,
    }),
  reconcile: () =>
    runReconcile({
      hub,
      settings,
      provenAt: optional(env.PROVEN_AT, Date.parse),
      wokenUntil: optional(env.WOKEN_UNTIL, Date.parse),
    }),
};

process.stdout.write(`${JSON.stringify(await commands[process.argv[2]](), undefined, 2)}\n`);
