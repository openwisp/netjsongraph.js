// Verify that CI reports unused files from Knip's JSON output.
const childProcess = require("child_process");

afterEach(() => jest.restoreAllMocks());

test("reports unused files in Knip's per-file issue format", () => {
  jest.spyOn(childProcess, "execSync").mockImplementation(() => {
    const error = new Error("Knip found issues");
    error.stdout = JSON.stringify({
      issues: [{file: "src/unused.js", files: [{name: "src/unused.js"}]}],
    });
    throw error;
  });
  const output = jest.spyOn(console, "error").mockImplementation(() => {});
  jest.spyOn(process, "exit").mockImplementation(() => {
    throw new Error("exit");
  });

  expect(() =>
    jest.isolateModules(() => jest.requireActual("../scripts/ci-knip")),
  ).toThrow("exit");
  expect(output).toHaveBeenCalledWith("Unused files:");
  expect(output).toHaveBeenCalledWith("  - src/unused.js");
});
