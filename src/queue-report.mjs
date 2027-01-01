import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const MINUTE = 60_000;

function parseRuns(text) {
  return text
    .split("\n")
    .filter((line) => line.length > 0)
    .map((line) => JSON.parse(line));
}

export function waitMinutes(run) {
  return Math.round((Date.parse(run.startedAt) - Date.parse(run.queuedAt)) / MINUTE);
}

export function median(values) {
  const sorted = values.sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

function percentile(values, share) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.ceil(sorted.length * share)];
}

function groupByWorkflow(runs) {
  const groups = {};
  for (const run of runs) {
    groups[run.workflow] ??= [];
    groups[run.workflow].push(run);
  }
  return groups;
}

export function summarize(runs) {
  return Object.entries(groupByWorkflow(runs)).map(([workflow, group]) => {
    const waits = group.map(waitMinutes);
    const failed = group.filter((run) => run.conclusion !== "success");
    return {
      workflow,
      runs: group.length,
      medianWait: median(waits),
      slowest: percentile(waits, 0.95),
      failureRate: failed.length / group.length,
    };
  });
}

export function toTable(rows) {
  const head =
    "| Workflow | Runs | Median wait | Slowest | Failed |\n| --- | --- | --- | --- | --- |";
  const body = rows.map(
    (row) =>
      `| ${row.workflow} | ${row.runs} | ${row.medianWait} min | ${row.slowest} min | ${Math.round(row.failureRate * 100)}% |`,
  );
  return [head, ...body].join("\n");
}

function readRuns(repository, limit) {
  const command = `gh run list --repo ${repository} --limit ${limit} --json workflowName,conclusion,createdAt,startedAt --jq '.[]'`;
  const output = execFileSync("bash", ["-c", command], { encoding: "utf8" });
  return parseRuns(output).map((run) => ({
    workflow: run.workflowName,
    conclusion: run.conclusion,
    queuedAt: run.createdAt,
    startedAt: run.startedAt,
  }));
}

function appendHistory(file, rows, now = new Date()) {
  const history = JSON.parse(readFileSync(file, "utf8"));
  history.push({ at: now.toISOString(), rows });
  writeFileSync(file, JSON.stringify(history));
  return history.length;
}

function compareWithHistory(history, rows) {
  const previous = history.at(-1).rows;
  return rows.map((row) => {
    const before = previous.find(({ workflow }) => workflow === row.workflow);
    return { ...row, change: row.medianWait - before.medianWait };
  });
}

export function report(repository, file) {
  const rows = summarize(readRuns(repository, 200));
  const history = JSON.parse(readFileSync(file, "utf8"));
  const compared = compareWithHistory(history, rows);
  appendHistory(file, rows);
  return toTable(compared);
}
