const TIME = String.raw`\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z`;
const LIMIT = String.raw`refused (?<refusals>\d+)x, last (?<refusedAt>${TIME})`;
const WAITING = new RegExp(`^Waits for quota until (?<until>${TIME}), ${LIMIT}$`, "u");
const REVIEWED = new RegExp(`^Reviewed, started (?<startedAt>${TIME})$`, "u");
const RUNNING = new RegExp(`^Review runs(?: as a test until (?<until>${TIME}), ${LIMIT})?$`, "u");

export const formatTime = (ms) => new Date(ms).toISOString().replace(/\.\d{3}Z$/u, "Z");

const formatLimit = (limit) =>
  `until ${formatTime(limit.until)}, refused ${limit.refusals}x, last ${formatTime(limit.refusedAt)}`;

export function formatStatus({ kind, limit, startedAt }) {
  switch (kind) {
    case "waiting":
      return { state: "pending", description: `Waits for quota ${formatLimit(limit)}` };
    case "running":
      return {
        state: "pending",
        description: limit ? `Review runs as a test ${formatLimit(limit)}` : "Review runs",
      };
    case "reviewed":
      return { state: "success", description: `Reviewed, started ${formatTime(startedAt)}` };
    case "failed":
      return { state: "error", description: "Review failed" };
    default:
      throw new Error(`unknown status ${kind}`);
  }
}

function readLimit({ until, refusals, refusedAt }) {
  return until === undefined
    ? undefined
    : { until: Date.parse(until), refusals: Number(refusals), refusedAt: Date.parse(refusedAt) };
}

export function parseStatus(status) {
  if (!status) {
    return { kind: "none" };
  }
  const since = Date.parse(status.createdAt);
  const state = status.state.toLowerCase();
  if (state === "success") {
    const reviewed = REVIEWED.exec(status.description);
    return {
      kind: "reviewed",
      since,
      startedAt: reviewed && Date.parse(reviewed.groups.startedAt),
    };
  }
  if (state !== "pending") {
    return { kind: "failed", since };
  }
  const waiting = WAITING.exec(status.description);
  if (waiting) {
    return { kind: "waiting", since, limit: readLimit(waiting.groups) };
  }
  const running = RUNNING.exec(status.description);
  if (running) {
    return { kind: "running", since, limit: readLimit(running.groups) };
  }
  throw new Error(`unreadable status: ${status.description}`);
}
