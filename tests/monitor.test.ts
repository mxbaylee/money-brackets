import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const report = createRequire(import.meta.url)("../scripts/report.cjs");

async function run(
  failure: string,
  changes = "",
  open: unknown[] = [],
  manual = false,
) {
  const calls: { action: string; data: Record<string, string> }[] = [];
  const record = (action: string) => (data: Record<string, string>) =>
    calls.push({ action, data });
  const summary = {
    addRaw: () => summary,
    addEOL: () => summary,
    write: () => {},
  };
  const previous = process.env.VALIDATED;
  process.env.VALIDATED = "success";
  try {
    await report(
      {
        context: {
          repo: { owner: "example", repo: "calculator" },
          runId: 12,
          eventName: manual ? "workflow_dispatch" : "schedule",
        },
        github: {
          paginate: async () => open,
          rest: {
            issues: { create: record("create"), update: record("update") },
            actions: { createWorkflowDispatch: record("dispatch") },
            pulls: { create: record("review") },
          },
        },
        core: { summary, warning: () => {}, setFailed: record("fail") },
        exec: {
          exec: async (_cmd: string, args: string[]) =>
            record("git")({ cmd: args.join(" ") }),
          getExecOutput: async () => ({ stdout: "public/data/status.json" }),
        },
      },
      {
        sources: {
          acs: { url: "https://example.com/", release: "2026-01-29", failure },
        },
        changes,
      },
    );
  } finally {
    if (previous === undefined) delete process.env.VALIDATED;
    else process.env.VALIDATED = previous;
  }
  return calls;
}

test("alert once, refresh the same issue, close it on recovery", async () => {
  const calls = await run("Checksum changed");
  const issue = calls.find((c) => c.action === "create")!.data;
  assert.deepEqual(issue.assignees, ["example"]);
  assert.match(issue.body, /Checksum changed/);
  assert.ok(calls.some((c) => c.action === "fail"));
  const open = [{ number: 1, title: issue.title }];
  const again = await run("Still unavailable", "", open);
  assert.ok(!again.some((c) => c.action === "create"));
  assert.ok(again.some((c) => c.action === "update"));
  const fixed = await run("", "", open);
  assert.equal(fixed.find((c) => c.action === "update")?.data.state, "closed");
  assert.ok(!fixed.some((c) => c.action === "review"));
});
test("publish only check dates to main and send candidate to a single review", async () => {
  const calls = await run("", "Changed thresholds");
  assert.ok(calls.some((c) => c.action === "dispatch"));
  assert.equal(calls.filter((c) => c.action === "review").length, 1);
  assert.deepEqual(
    calls
      .filter((c) => c.action === "git" && c.data.cmd.startsWith("push"))
      .map((c) => c.data.cmd),
    ["push origin HEAD:main", "push origin HEAD:refs/heads/data/review-12"],
  );
  const pending = await run("", "Changed thresholds", [
    {
      title: "📊 Review data edition 2027.1",
      pull_request: {},
      created_at: "2020-01-01",
    },
  ]);
  assert.ok(!pending.some((c) => c.action === "review"));
  assert.ok(
    pending.some(
      (c) => c.action === "create" && c.data.title.includes("Pending review"),
    ),
  );
  assert.deepEqual(await run("", "Changed thresholds", [], true), []);
});
