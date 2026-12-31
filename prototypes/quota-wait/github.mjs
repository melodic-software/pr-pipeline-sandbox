import { formatStatus, formatTime, parseStatus } from "./status.mjs";

const API = "https://api.github.com";
const ALARM_TITLE = "Quota wait until ";
const PULL_REQUESTS = `
  query (
    $owner: String!, $name: String!, $context: String!
    $states: [PullRequestState!]!, $orderBy: IssueOrder, $cursor: String
  ) {
    repository(owner: $owner, name: $name) {
      pullRequests(states: $states, orderBy: $orderBy, first: 100, after: $cursor) {
        pageInfo { hasNextPage endCursor }
        nodes {
          number
          headRefName
          isCrossRepository
          commits(last: 1) {
            nodes { commit { oid status { context(name: $context) { state description createdAt } } } }
          }
        }
      }
    }
  }`;

const ownNodes = (nodes, settings) =>
  nodes.filter(
    (node) => !node.isCrossRepository && node.headRefName.startsWith(settings.branchPrefix),
  );

export function toItems(nodes, settings) {
  return ownNodes(nodes, settings).map((node) => {
    const { commit } = node.commits.nodes[0];
    return { number: node.number, sha: commit.oid, status: parseStatus(commit.status?.context) };
  });
}

export function toResults(nodes, settings) {
  return ownNodes(nodes, settings)
    .map((node) => node.commits.nodes[0]?.commit.status?.context)
    .filter((status) => status?.state === "SUCCESS")
    .map(parseStatus);
}

export const timerMinutesOf = (environment) =>
  environment.protection_rules.find((rule) => rule.type === "wait_timer")?.wait_timer;

export function createHub({ settings, repository, token, runId, serverUrl }) {
  const [owner, name] = repository.split("/");

  async function call(method, path, body) {
    const response = await fetch(`${API}${path}`, {
      method,
      headers: { accept: "application/vnd.github+json", authorization: `Bearer ${token}` },
      body: body && JSON.stringify(body),
    });
    if (!response.ok) {
      throw new Error(`${method} ${path}: ${response.status} ${await response.text()}`);
    }
    return response.status === 204 ? undefined : response.json();
  }

  const dispatch = (workflow, inputs) =>
    call("POST", `/repos/${repository}/actions/workflows/${workflow}/dispatches`, {
      ref: "main",
      inputs,
    });

  async function readPage(filter) {
    const variables = { owner, name, context: settings.statusContext, ...filter };
    const answer = await call("POST", "/graphql", { query: PULL_REQUESTS, variables });
    if (answer.errors) {
      throw new Error(JSON.stringify(answer.errors));
    }
    return answer.data.repository.pullRequests;
  }

  return {
    now: () => Date.now(),

    async readPullRequests() {
      const items = [];
      let cursor;
      do {
        const page = await readPage({ states: ["OPEN"], cursor });
        items.push(...toItems(page.nodes, settings));
        cursor = page.pageInfo.hasNextPage ? page.pageInfo.endCursor : undefined;
      } while (cursor);
      return items;
    },

    async readClosedResults() {
      const lastChanged = { field: "UPDATED_AT", direction: "DESC" };
      const page = await readPage({ states: ["MERGED", "CLOSED"], orderBy: lastChanged });
      return toResults(page.nodes, settings);
    },

    async readStatus(sha) {
      const statuses = await call(
        "GET",
        `/repos/${repository}/commits/${sha}/statuses?per_page=100`,
      );
      const newest = statuses.find((status) => status.context === settings.statusContext);
      return parseStatus(newest && { ...newest, createdAt: newest.created_at });
    },

    setStatus: (sha, status) =>
      call("POST", `/repos/${repository}/statuses/${sha}`, {
        ...formatStatus(status),
        context: settings.statusContext,
        target_url: `${serverUrl}/${repository}/actions/runs/${runId}`,
      }),

    startReview: (number) =>
      dispatch(settings.workflows.review, { "pull-request": String(number) }),

    async readAlarm() {
      const { workflow_runs: runs } = await call(
        "GET",
        `/repos/${repository}/actions/workflows/${settings.workflows.wait}/runs?per_page=50`,
      );
      const run = runs.find(
        (entry) =>
          entry.status !== "completed" &&
          entry.id !== runId &&
          entry.display_title.startsWith(ALARM_TITLE),
      );
      return run && { id: run.id, until: Date.parse(run.display_title.slice(ALARM_TITLE.length)) };
    },

    async setAlarm({ until, timer: { environment, minutes } }) {
      const found = timerMinutesOf(
        await call("GET", `/repos/${repository}/environments/${environment}`),
      );
      if (found !== minutes) {
        throw new Error(`${environment} waits ${found ?? 0} minutes, the settings say ${minutes}`);
      }
      await dispatch(settings.workflows.wait, { timer: environment, until: formatTime(until) });
    },

    cancelAlarm: (alarm) =>
      call("POST", `/repos/${repository}/actions/runs/${alarm.id}/cancel`).catch((error) =>
        process.stdout.write(`alarm ${alarm.id} was not cancelled: ${error.message}\n`),
      ),

    async tellPerson(until) {
      process.stdout.write(
        `::warning title=Reviews wait for quota::Next test at ${formatTime(until)}\n`,
      );
    },

    async readFile(branch, file) {
      const answer = await call("GET", `/repos/${repository}/contents/${file}?ref=${branch}`);
      return Buffer.from(answer.content, "base64").toString("utf8");
    },
  };
}
