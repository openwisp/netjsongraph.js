// Verify that CI reports unused files from Knip's JSON output.
const {spawnSync} = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");

const root = path.resolve(__dirname, "..");
const script = path.join(root, "scripts", "ci-knip.js");

test("reports unused files in Knip's per-file issue format", () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "ci-knip-"));
  try {
    fs.writeFileSync(
      path.join(directory, "npx"),
      '#!/bin/sh\ncat "$KNIP_REPORT"\nexit 1\n',
      {mode: 0o755},
    );
    const report = path.join(directory, "report.json");
    fs.writeFileSync(
      report,
      JSON.stringify({
        issues: [
          {file: "src/unused.js", files: [{name: "src/unused.js"}]},
          {file: "test/unused.test.js", files: [{name: "test/unused.test.js"}]},
        ],
      }),
    );
    const result = spawnSync(process.execPath, [script], {
      cwd: root,
      encoding: "utf8",
      env: {
        ...process.env,
        PATH: `${directory}${path.delimiter}${process.env.PATH}`,
        KNIP_REPORT: report,
      },
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("Unused files:");
    expect(result.stderr).toContain("src/unused.js");
    expect(result.stderr).toContain("test/unused.test.js");
  } finally {
    fs.rmSync(directory, {recursive: true, force: true});
  }
});
