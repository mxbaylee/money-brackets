// Executed only on the default branch, after checking the downloaded data.
module.exports = async ({ github, context, core, exec }) => {
  const repo = context.repo;
  const run = `https://github.com/${repo.owner}/${repo.repo}/actions/runs/${context.runId}`;
  const report = require("../monitor-report.json");
  const dry =
    context.eventName === "workflow_dispatch" && process.env.APPLY !== "true";
  const issues = await github.paginate(github.rest.issues.listForRepo, {
    ...repo,
    state: "open",
    creator: "github-actions[bot]",
    per_page: 100,
  });
  const pending = issues.find(
    (i) => i.pull_request && i.title.startsWith("📊 Review data edition "),
  );
  let failures = false;
  async function notify(key, problem, details) {
    const title = "🔎 Money Brackets data check · " + key;
    const found = issues.find((i) => i.title === title && !i.pull_request);
    const body =
      details +
      `\n\n[Check run](${run}) · [Recovery guide](https://github.com/${repo.owner}/${repo.repo}/blob/main/docs/data.md)`;
    if (problem) {
      core.warning(title + " " + details);
      failures = true;
    }
    if (dry) return;
    if (found) {
      await github.rest.issues.update({
        ...repo,
        issue_number: found.number,
        ...(problem ? { body } : { state: "closed" }),
      });
    } else if (problem) {
      await github.rest.issues.create({
        ...repo,
        title,
        body,
        assignees: [repo.owner],
      });
    }
  }
  for (const [id, s] of Object.entries(report.sources)) {
    const details = `[Publisher](${s.url}) · Baseline ${s.release}\n\n${s.failure}`;
    await notify(id.toUpperCase(), !!s.failure, details);
    core.summary
      .addRaw(id.toUpperCase() + (s.failure ? " failed" : " verified"), true)
      .addEOL();
  }
  await notify(
    "Pending review",
    !!pending && Date.now() - Date.parse(pending.created_at) >= 30 * 86400000,
    pending
      ? `Please review [the update](${pending.html_url}) or close it to let the next run rebuild it.`
      : "",
  );
  const invalid = process.env.VALIDATED !== "success";
  await notify(
    "Validation",
    invalid,
    "The build or comparison tests failed. Review the check log before releasing data.",
  );
  await core.summary
    .addRaw(report.changes || "No changes to verified tables.")
    .write();
  if (!dry && !invalid) {
    const git = (...args) => exec.exec("git", args);
    await git("add", "public/data/status.json");
    const status = await exec.getExecOutput("git", [
      "diff",
      "--cached",
      "--name-only",
    ]);
    if (status.stdout.trim()) {
      await git("commit", "-m", "📅 Record successful source checks");
      await git("push", "origin", "HEAD:main");
      await github.rest.actions.createWorkflowDispatch({
        ...repo,
        workflow_id: "pages.yml",
        ref: "main",
      });
    }
    if (report.changes && !pending) {
      const edition = require("../public/data/editions.json").current;
      const branch = "data/review-" + context.runId;
      await git("add", "public/data");
      await git("commit", "-m", "📊 Prepare edition " + edition);
      await git("push", "origin", "HEAD:refs/heads/" + branch);
      await github.rest.pulls.create({
        ...repo,
        head: branch,
        base: "main",
        title: "📊 Review data edition " + edition,
        body:
          report.changes +
          `\n\n[Validation run](${run}). Check the data dates, updated comparisons, archived names, and any corrections before merging.`,
      });
    }
  }
  if (failures) core.setFailed("One or more data checks require attention");
};
