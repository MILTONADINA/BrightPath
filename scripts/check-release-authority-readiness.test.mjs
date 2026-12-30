import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import {
  releaseAuthorityFixture,
  releaseAuthorityProblems,
} from "./check-release-authority-readiness.mjs";

const checker = new URL("./check-release-authority-readiness.mjs", import.meta.url)
  .pathname;

test("intact release-admission path (guard -> helper -> code) passes", () => {
  assert.deepEqual(releaseAuthorityProblems(releaseAuthorityFixture()), []);
});

test("guard that no longer refuses when no release authority is installed fails", () => {
  const documents = releaseAuthorityFixture();
  documents.releaseGuard = documents.releaseGuard.replace(
    "throw releaseAuthorityUnavailable();",
    "return true;",
  );
  const problems = releaseAuthorityProblems(documents);
  assert.ok(
    problems.some((p) => p.includes("must refuse with releaseAuthorityUnavailable()")),
    problems.join("\n"),
  );
});

test("guard that drops the helper import fails", () => {
  const documents = releaseAuthorityFixture();
  documents.releaseGuard = documents.releaseGuard.replace(
    "import { releaseAuthorityUnavailable } from './preprincipal-unavailable.helper';",
    "",
  );
  assert.ok(releaseAuthorityProblems(documents).length > 0);
});

test("helper that no longer carries RELEASE_AUTHORITY_UNAVAILABLE fails", () => {
  const documents = releaseAuthorityFixture();
  documents.releaseHelper = documents.releaseHelper.replace(
    "'RELEASE_AUTHORITY_UNAVAILABLE'",
    "'SERVICE_UNAVAILABLE'",
  );
  const problems = releaseAuthorityProblems(documents);
  assert.ok(
    problems.some((p) => p.includes("RELEASE_AUTHORITY_UNAVAILABLE")),
    problems.join("\n"),
  );
});

test("checker --selftest passes", () => {
  const result = spawnSync(process.execPath, [checker, "--selftest"], {
    encoding: "utf8",
  });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /PASS: release-authority fail-closed selftest/);
});
