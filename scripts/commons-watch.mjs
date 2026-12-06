#!/usr/bin/env node
/**
 * commons-watch: the one alert channel for the nightly Commons check.
 *
 *   node scripts/commons-watch.mjs --report out/report.json [--repo datasets/datapressr] [--org datasets] [--dry-run]
 *
 * Keeps one open issue in --repo titled "Commons watch". Its body is rewritten
 * each run: datasets failing the nightly check (dataset, first error, since
 * when) and issues or PRs on the org's repos that outside users opened or
 * commented on in the last 24 hours. When the failing set changed since the
 * last run, or there is new outside activity, the run adds a comment, so the
 * thread is the history of what broke when. Nothing happens when nothing
 * changed. The consumer is the weekly sweep an agent runs (datasets/factory
 * bead factory-but.10.27): one bead per real fault, then the fix. Needs a
 * GITHUB_TOKEN with issues:write on --repo. Dependency-free.
 */
import { readFileSync, realpathSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const TITLE = "Commons watch";
const MARK = "<!-- commons-watch -->";
const UA = { "user-agent": "datasets-commons-watch", accept: "application/vnd.github+json" };
const BOTS = /\[bot\]$|^github-actions$|^dependabot$|^datasets-bot$/;

async function gh(path, { method = "GET", body } = {}) {
  const headers = { ...UA, authorization: `Bearer ${process.env.GITHUB_TOKEN}` };
  const res = await fetch(`https://api.github.com${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(60000) });
  if (!res.ok) throw new Error(`GitHub ${method} ${path}: HTTP ${res.status} ${(await res.text()).slice(0, 200)}`);
  return res.status === 204 ? null : res.json();
}

/** Failing datasets from a report: [{name, url, error}]. */
export function failing(report) {
  const results = Array.isArray(report) ? report : report.results ?? [];
  return results.filter((r) => r.status === "fail").map((r) => ({ name: r.name, url: r.url, error: (r.errors?.[0] ?? "").replace(/\s+/g, " ").slice(0, 200) }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** `since` per dataset: carried over from the previous body when the dataset was already failing. */
export function sinceDates(prevBody, names, today) {
  const out = {};
  const prev = prevBody?.match(/<!-- failing: (.*?) -->/)?.[1];
  const prevMap = Object.fromEntries((prev ? prev.split(",") : []).filter(Boolean).map((e) => e.split("@")));
  for (const n of names) out[n] = prevMap[n] ?? today;
  return out;
}

/** Issues and PRs in the org with activity in the last `hours`, bots excluded (our own comments count: cheap, and the sweep dedupes). */
export async function outsideActivity(org, { hours = 24, now = new Date() } = {}) {
  const since = new Date(now.getTime() - hours * 3600e3).toISOString().slice(0, 19) + "Z";
  const q = encodeURIComponent(`org:${org} updated:>=${since}`);
  const j = await gh(`/search/issues?q=${q}&sort=updated&order=desc&per_page=100`);
  const items = [];
  for (const it of j.items ?? []) {
    if (BOTS.test(it.user?.login ?? "")) continue;
    const repo = it.repository_url.split("/").pop();
    if (repo === "datapressr" && it.title === TITLE) continue;
    items.push({ repo, number: it.number, url: it.html_url, title: it.title, user: it.user.login, kind: it.pull_request ? "PR" : "issue", updated: it.updated_at.slice(0, 10), comments: it.comments });
  }
  return items;
}

export function formatBody({ date, complete, fails, since, activity, runUrl }) {
  const lines = [MARK, `<!-- failing: ${fails.map((f) => `${f.name}@${since[f.name]}`).join(",")} -->`,
    `Nightly Commons check, ${date}${complete ? "" : " (**partial run**: not every repo was checked)"}. Rules: [dataset-standard.md](https://github.com/datasets/datapressr/blob/main/docs/dataset-standard.md). Run: ${runUrl ?? "(local)"}.`,
    "", `## Datasets failing (${fails.length})`, ""];
  if (fails.length) {
    lines.push("| Dataset | Since | First error |", "|---|---|---|");
    for (const f of fails) lines.push(`| [${f.name}](${f.url}) | ${since[f.name]} | ${f.error.replace(/\|/g, "\\|")} |`);
  } else lines.push("None.");
  lines.push("", `## Issues and PRs with activity in the last 24 hours (bots excluded) (${activity.length})`, "");
  if (activity.length) {
    for (const a of activity) lines.push(`- ${a.kind} [${a.repo}#${a.number}](${a.url}) by ${a.user}: ${a.title.replace(/\n/g, " ")}`);
  } else lines.push("None.");
  lines.push("", "For agents: the weekly sweep (factory-but.10.27) opens one bead per real fault and fixes it. Replying on or closing a user's issue is ask-first.");
  return lines.join("\n");
}

/** What changed between the previous body and now, as a comment; null if nothing. */
export function changeComment(prevBody, fails, activity, date) {
  const prev = new Set((prevBody?.match(/<!-- failing: (.*?) -->/)?.[1] ?? "").split(",").filter(Boolean).map((e) => e.split("@")[0]));
  const cur = new Set(fails.map((f) => f.name));
  const added = [...cur].filter((n) => !prev.has(n));
  const fixed = [...prev].filter((n) => !cur.has(n));
  if (!added.length && !fixed.length && !activity.length) return null;
  const lines = [`**${date}**`];
  for (const n of added) lines.push(`- now failing: **${n}**: ${fails.find((f) => f.name === n).error}`);
  for (const n of fixed) lines.push(`- recovered: ${n}`);
  for (const a of activity) lines.push(`- ${a.kind} [${a.repo}#${a.number}](${a.url}) by ${a.user}: ${a.title.replace(/\n/g, " ")}`);
  return lines.join("\n");
}

export async function run({ reportPath, repo, org, dryRun = false, now = new Date(), runUrl }) {
  const report = JSON.parse(readFileSync(reportPath, "utf8"));
  const date = now.toISOString().slice(0, 10);
  const complete = Array.isArray(report) ? true : report.complete !== false;
  const fails = failing(report);
  const activity = await outsideActivity(org, { now });
  const open = (await gh(`/repos/${repo}/issues?state=open&per_page=100`)).find((i) => i.title === TITLE && !i.pull_request);
  const since = sinceDates(open?.body, fails.map((f) => f.name), date);
  const body = formatBody({ date, complete, fails, since, activity, runUrl });
  const comment = changeComment(open?.body, fails, activity, date);
  if (dryRun) return { body, comment, issue: open?.html_url ?? null };
  let issue = open;
  if (!issue) {
    if (!fails.length && !activity.length) return { body, comment: null, issue: null };
    issue = await gh(`/repos/${repo}/issues`, { method: "POST", body: { title: TITLE, body } });
  } else await gh(`/repos/${repo}/issues/${issue.number}`, { method: "PATCH", body: { body } });
  if (comment) await gh(`/repos/${repo}/issues/${issue.number}/comments`, { method: "POST", body: { body: comment } });
  return { body, comment, issue: issue.html_url };
}

const isEntryPoint = (() => {
  try { return import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href; } catch { return false; }
})();
if (isEntryPoint) {
  const args = process.argv.slice(2);
  const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
  if (!process.env.GITHUB_TOKEN) { console.error("GITHUB_TOKEN is required"); process.exit(2); }
  const r = await run({ reportPath: opt("--report", "out/report.json"), repo: opt("--repo", "datasets/datapressr"), org: opt("--org", "datasets"), dryRun: args.includes("--dry-run"), runUrl: process.env.RUN_URL });
  console.log(r.body);
  console.log("\n--- comment ---\n" + (r.comment ?? "(no change)"));
  console.log(`\nissue: ${r.issue ?? "(none)"}`);
}
