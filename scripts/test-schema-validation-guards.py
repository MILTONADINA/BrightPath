#!/usr/bin/env python3
"""Regression checks for the migration-to-Supabase-types freshness gate."""

from __future__ import annotations

import os
from pathlib import Path
import subprocess
import sys
import tempfile


REPO_ROOT = Path(__file__).resolve().parents[1]


def read(relative_path: str) -> str:
    if len(sys.argv) == 3 and sys.argv[1] == "--git-ref":
        result = subprocess.run(
            ["git", "show", f"{sys.argv[2]}:{relative_path}"],
            cwd=REPO_ROOT,
            check=True,
            capture_output=True,
            text=True,
        )
        return result.stdout
    if len(sys.argv) != 1:
        raise SystemExit(f"usage: {sys.argv[0]} [--git-ref REF]")
    return (REPO_ROOT / relative_path).read_text(encoding="utf-8")


def run_block(workflow: str, step_name: str) -> str:
    lines = workflow.splitlines()
    marker = f"      - name: {step_name}"
    try:
        start = lines.index(marker)
        run_index = next(
            index
            for index in range(start + 1, len(lines))
            if lines[index].startswith("        run: |")
        )
    except (ValueError, StopIteration):
        return ""

    body: list[str] = []
    for line in lines[run_index + 1 :]:
        if line.strip() and not line.startswith("          "):
            break
        body.append(line[10:] if line else "")
    return "\n".join(body)


def job_blocks(workflow: str) -> dict[str, str]:
    """Split the `jobs:` mapping into {job_id: body}, comments removed.

    Steps of a job run in series and stop at the first failure, so "which job
    owns this step" is the only thing that decides whether a later gate can
    ever execute.
    """
    lines = [
        line for line in workflow.splitlines() if not line.strip().startswith("#")
    ]
    try:
        start = lines.index("jobs:")
    except ValueError:
        return {}

    blocks: dict[str, list[str]] = {}
    current: str | None = None
    for line in lines[start + 1 :]:
        if line.strip() and not line.startswith(" "):
            break
        stripped = line.strip()
        if line.startswith("  ") and not line.startswith("   ") and stripped.endswith(":"):
            current = stripped[:-1]
            blocks[current] = []
            continue
        if current is not None:
            blocks[current].append(line)
    return {name: "\n".join(body) for name, body in blocks.items()}


def owning_job(workflow: str, needle: str) -> str | None:
    for job_id, body in job_blocks(workflow).items():
        if needle in body:
            return job_id
    return None


def run_freshness_fixture(
    script: str,
    *,
    committed: str,
    generated: str,
    tracked: bool = True,
) -> subprocess.CompletedProcess[str]:
    """Execute the freshness step against a throwaway git repo.

    `committed` is what the repository holds for types.ts; `generated` is what a
    fake `pnpm ... gen types` emits.
    """
    with tempfile.TemporaryDirectory(prefix="brightpath-schema-guard-") as temp:
        fixture = Path(temp)
        types_file = fixture / "apps/portal/src/integrations/supabase/types.ts"
        types_file.parent.mkdir(parents=True)

        subprocess.run(["git", "init", "-q"], cwd=fixture, check=True)
        commit = [
            "git",
            "-c",
            "user.name=BrightPath Test",
            "-c",
            "user.email=tests@brightpath.invalid",
            "commit",
            "-qm",
            "fixture",
        ]
        if tracked:
            types_file.write_text(committed, encoding="utf-8")
            subprocess.run(["git", "add", "."], cwd=fixture, check=True)
            subprocess.run(commit, cwd=fixture, check=True)
        else:
            # types.ts exists on disk but was never committed: `git diff` is
            # blind to untracked files, so an unguarded gate passes vacuously.
            (fixture / "README.md").write_text("fixture\n", encoding="utf-8")
            subprocess.run(["git", "add", "README.md"], cwd=fixture, check=True)
            subprocess.run(commit, cwd=fixture, check=True)
            types_file.write_text(committed, encoding="utf-8")

        fake_bin = fixture / "fake-bin"
        fake_bin.mkdir()
        fake_pnpm = fake_bin / "pnpm"
        fake_pnpm.write_text(
            "#!/bin/sh\n"
            "set -eu\n"
            'case "$*" in\n'
            '  *"gen types typescript --local --workdir $BP_SUPABASE_WORKDIR"*) printf %s '
            f"'{generated}'"
            " > apps/portal/src/integrations/supabase/types.ts ;;\n"
            "  *) exit 0 ;;\n"
            "esac\n",
            encoding="utf-8",
        )
        fake_pnpm.chmod(0o755)

        return subprocess.run(
            ["bash", "-c", script],
            cwd=fixture,
            env=os.environ
            | {
                "PATH": f"{fake_bin}:{os.environ['PATH']}",
                "BP_SUPABASE_WORKDIR": str(fixture / "job-supabase"),
            },
            capture_output=True,
            text=True,
        )


# INV-VERIFY-225: on the self-hosted runners several job slots share one Docker
# daemon and one network. supabase/config.toml (generated, never hand-edited)
# fixes project_id - which names the CLI's containers and volumes - and every
# port, so the job must run the CLI on its own prepared workdir, stop that
# project whatever happens, and never address a hosted project.
_WORKDIR = '--workdir "$BP_SUPABASE_WORKDIR"'
_PREPARE = "node scripts/ci/supabase-job-stack.mjs prepare"
_STOP = f"pnpm exec supabase stop --no-backup {_WORKDIR}"
_REMOTE = ("--linked", "--project-ref", "--project-id", "--db-url", "supabase link",
           "secrets.", "SUPABASE_ACCESS_TOKEN", "SUPABASE_DB_PASSWORD")


def _steps(body: str) -> list[str]:
    return ["      - " + chunk for chunk in body.split("\n      - ")[1:]]


def shared_daemon_failures(job: str, body: str) -> list[str]:
    failures: list[str] = []
    if _PREPARE not in body or 'BP_SUPABASE_WORKDIR=' not in body:
        failures.append(
            f"job '{job}' does not prepare a job-private Supabase workdir "
            f"({_PREPARE}) into BP_SUPABASE_WORKDIR"
        )
    for line in body.splitlines():
        command = line.strip().removeprefix("run:").strip()
        if command.startswith("echo "):
            continue  # a developer hint, not a CLI call
        if "exec supabase" in command and "--workdir" not in command:
            failures.append(f"job '{job}' runs the Supabase CLI without its workdir: {line.strip()}")
    if not any("if: always()" in step and _STOP in step for step in _steps(body)):
        failures.append(
            f"job '{job}' has no if: always() step running {_STOP} - a failed or "
            "cancelled run leaves its stack on the shared daemon"
        )
    for needle in _REMOTE:
        if needle in body:
            failures.append(f"job '{job}' addresses a hosted Supabase target ({needle})")
    return failures


def check(workflow: str, validator: str) -> list[str]:
    """Every rule of this gate, applied to one workflow/validator pair."""
    failures: list[str] = []

    if f"pnpm exec supabase db start {_WORKDIR}" not in workflow:
        failures.append("schema workflow does not build a database from local migrations")
    for trigger_path in (
        "apps/portal/src/integrations/supabase/types.ts",
        "scripts/validate-schema.ts",
        ".github/workflows/schema-validation.yml",
    ):
        if workflow.count(f"- '{trigger_path}'") < 2:
            failures.append(
                f"schema workflow push/PR filters do not cover {trigger_path}"
            )
    if (
        f"pnpm exec supabase gen types typescript --local {_WORKDIR} > "
        "apps/portal/src/integrations/supabase/types.ts"
        not in workflow
    ):
        failures.append("schema workflow does not regenerate the committed Supabase types")
    if (
        "git diff --ignore-space-at-eol --exit-code --quiet -- "
        "apps/portal/src/integrations/supabase/types.ts"
        not in workflow
    ):
        failures.append("schema workflow does not fail when generated types change")
    if "../apps/portal/src/integrations/supabase/types.ts" not in validator:
        failures.append("schema validator still resolves types.ts outside apps/portal")
    if "walkTypeScriptFiles(API_DIR)" not in validator:
        failures.append("schema validator does not recursively scan nested API modules")
    if "MIN_API_FILES" not in validator:
        failures.append("schema validator has no scanned-file floor")
    ignored_block = validator.partition("const IGNORED_TABLES")[2].partition("]);")[0]
    if "'user_roles'" in ignored_block:
        failures.append("schema validator still suppresses user_roles")

    missing_types_block = validator.partition(
        "if (result.missingFromTypes.length > 0) {"
    )[2].partition("}")[0]
    if "hasErrors = true" not in missing_types_block:
        failures.append("schema validator treats missing generated table types as warnings")

    # Reachability. `pnpm --filter @brightpath/portal db:validate` exits 1 on
    # every run of this repository (userConsents.ts reads public.user_consents,
    # which the committed types.ts does not declare). While both lived in one
    # job, the steps after it - including this gate - never executed at all.
    # Independent gates belong in independent jobs so neither can mask the other.
    validate_job = owning_job(workflow, "db:validate")
    freshness_job = owning_job(workflow, "Verify generated types match migrations")
    if freshness_job is None:
        failures.append("generated-type freshness step is not inside any job")
    elif validate_job is not None and freshness_job == validate_job:
        failures.append(
            "generated-type freshness gate shares job "
            f"'{freshness_job}' with db:validate - a db:validate failure makes "
            "the drift gate unreachable"
        )
    if freshness_job is not None:
        freshness_body = job_blocks(workflow).get(freshness_job, "")
        if "needs:" in freshness_body:
            failures.append(
                f"job '{freshness_job}' declares needs: - the drift gate is "
                "skipped whenever the job it depends on fails"
            )
        failures.extend(shared_daemon_failures(freshness_job, freshness_body))

    freshness_script = run_block(
        workflow, "Verify generated types match migrations"
    )
    if not freshness_script:
        failures.append("generated-type freshness step is missing or has no run block")
    else:
        drifted = run_freshness_fixture(
            freshness_script,
            committed="committed schema\n",
            generated="generated schema\n",
        )
        if drifted.returncode == 0:
            failures.append(
                "freshness step reports success after generation changes types.ts"
            )

        # A gate that can only ever be red is not a gate. Regenerating identical
        # output must pass, otherwise the only way to a green board is deleting
        # the check.
        matched = run_freshness_fixture(
            freshness_script,
            committed="export type Database = { public: { Tables: {} } }\n",
            generated="export type Database = { public: { Tables: {} } }\n",
        )
        if matched.returncode != 0:
            failures.append(
                "freshness step fails even when generated types match the "
                f"committed file: {matched.stdout.strip()} {matched.stderr.strip()}"
            )

        # `git diff` is blind to untracked paths, so an unguarded gate would
        # report success while comparing against nothing at all.
        untracked = run_freshness_fixture(
            freshness_script,
            committed="committed schema\n",
            generated="generated schema\n",
            tracked=False,
        )
        if untracked.returncode == 0:
            failures.append(
                "freshness step passes vacuously when types.ts is untracked"
            )
        elif "is not tracked by git" not in untracked.stdout + untracked.stderr:
            failures.append(
                "freshness step fails on an untracked types.ts without naming "
                "the cause"
            )

    return failures


# --- Mutation proof (INV-VERIFY-001) ----------------------------------------
# Every rule of check() is exercised against a synthetic workflow/validator
# pair written to a temp dir: the clean fixtures must be accepted with zero
# findings, and each hostile fixture (one per rule) must be rejected with the
# finding that names that rule. Fixtures are self-contained, so the proof does
# not depend on the current repository files.

_TYPES = "apps/portal/src/integrations/supabase/types.ts"
_REGEN = f"pnpm exec supabase gen types typescript --local {_WORKDIR} > {_TYPES}"
_DIFF = f"git diff --ignore-space-at-eol --exit-code --quiet -- {_TYPES}"
_UNTRACKED_GUARD = (
    f"          if ! git ls-files --error-unmatch {_TYPES} > /dev/null 2>&1; then\n"
    f'            echo "::error::{_TYPES} is not tracked by git"\n'
    "            exit 1\n"
    "          fi\n"
)
_FRESHNESS_RUN = (
    "        run: |\n"
    "          set -euo pipefail\n"
    + _UNTRACKED_GUARD
    + f"          {_REGEN}\n"
    f"          if ! {_DIFF}; then\n"
    '            echo "::error::Supabase types are stale"\n'
    "            exit 1\n"
    "          fi\n"
)
_FILTERS = (
    "      - 'supabase/migrations/**'\n"
    f"      - '{_TYPES}'\n"
    "      - 'scripts/validate-schema.ts'\n"
    "      - '.github/workflows/schema-validation.yml'\n"
)
_VALIDATE_JOB = (
    "  validate-schema:\n"
    "    runs-on: ubuntu-latest\n"
    "    steps:\n"
    "      - name: Validate schema consistency\n"
    "        run: pnpm --filter @brightpath/portal db:validate\n"
)
_FRESHNESS_JOB = (
    "  generated-types-freshness:\n"
    "    runs-on: ubuntu-latest\n"
    "    steps:\n"
    "      - name: Prepare a job-private Supabase workdir\n"
    "        run: |\n"
    f"          {_PREPARE} \"$RUNNER_TEMP/sb\"\n"
    '          echo "BP_SUPABASE_WORKDIR=$RUNNER_TEMP/sb" >> "$GITHUB_ENV"\n'
    "      - name: Start local database from migrations\n"
    f"        run: pnpm exec supabase db start {_WORKDIR}\n"
    "      - name: Verify generated types match migrations\n"
    + _FRESHNESS_RUN
    + "      - name: Stop the job's local Supabase stack\n"
    "        if: always()\n"
    f"        run: {_STOP}\n"
)
CLEAN_WORKFLOW = (
    "name: Schema Validation\n"
    "on:\n"
    "  pull_request:\n"
    "    paths:\n"
    + _FILTERS
    + "  push:\n"
    "    paths:\n"
    + _FILTERS
    + "jobs:\n"
    + _VALIDATE_JOB
    + _FRESHNESS_JOB
)
# Accept variant: job order swapped, and comment lines inside the freshness job
# that mention `needs:` and db:validate - comments are not YAML keys and must
# not be mistaken for a dependency or a shared step.
CLEAN_WORKFLOW_COMMENTED = (
    CLEAN_WORKFLOW.partition("jobs:\n")[0]
    + "jobs:\n"
    + _FRESHNESS_JOB.replace(
        "    steps:\n",
        "    # needs: validate-schema was removed on purpose\n"
        "    # never run db:validate here\n"
        "    steps:\n",
        1,
    )
    + _VALIDATE_JOB
)
CLEAN_VALIDATOR = (
    "const TYPES_FILE = path.join(__dirname, "
    f"'../{_TYPES}');\n"
    "const MIN_API_FILES = 250;\n"
    "const IGNORED_TABLES = new Set([\n"
    "  'users',\n"
    "]);\n"
    "const apiFiles = walkTypeScriptFiles(API_DIR);\n"
    "if (result.missingFromTypes.length > 0) {\n"
    "  hasErrors = true;\n"
    "}\n"
)


def _swap(text: str, old: str, new: str) -> str:
    if old not in text:
        raise AssertionError(f"selftest fixture drift: {old!r} not in fixture")
    return text.replace(old, new)


def _drop_filter(path: str) -> str:
    # Only the push filter loses the path; the PR filter still lists it.
    head, sep, tail = CLEAN_WORKFLOW.partition("  push:\n")
    return head + sep + _swap(tail, f"      - '{path}'\n", "")


# (name, workflow, validator, substring the rejecting finding must contain)
HOSTILE_CASES: list[tuple[str, str, str, str]] = [
    (
        "no database built from migrations",
        _swap(CLEAN_WORKFLOW, f"pnpm exec supabase db start {_WORKDIR}", "echo skip-db"),
        CLEAN_VALIDATOR,
        "does not build a database from local migrations",
    ),
    *[
        (
            f"push filter omits {path}",
            _drop_filter(path),
            CLEAN_VALIDATOR,
            f"push/PR filters do not cover {path}",
        )
        for path in (_TYPES, "scripts/validate-schema.ts", ".github/workflows/schema-validation.yml")
    ],
    (
        "types are never regenerated",
        _swap(CLEAN_WORKFLOW, f"          {_REGEN}\n", "          true\n"),
        CLEAN_VALIDATOR,
        "does not regenerate the committed Supabase types",
    ),
    (
        "drift diff is not fail-closed",
        _swap(CLEAN_WORKFLOW, _DIFF, _DIFF.replace("--exit-code ", "")),
        CLEAN_VALIDATOR,
        "does not fail when generated types change",
    ),
    (
        "validator resolves types.ts outside apps/portal",
        CLEAN_WORKFLOW,
        _swap(CLEAN_VALIDATOR, f"'../{_TYPES}'", "'../src/integrations/supabase/types.ts'"),
        "resolves types.ts outside apps/portal",
    ),
    (
        "validator scans only top-level API files",
        CLEAN_WORKFLOW,
        _swap(CLEAN_VALIDATOR, "walkTypeScriptFiles(API_DIR)", "readdirSync(API_DIR)"),
        "does not recursively scan nested API modules",
    ),
    (
        "validator has no scanned-file floor",
        CLEAN_WORKFLOW,
        _swap(CLEAN_VALIDATOR, "const MIN_API_FILES = 250;\n", ""),
        "has no scanned-file floor",
    ),
    (
        "validator suppresses user_roles",
        CLEAN_WORKFLOW,
        _swap(CLEAN_VALIDATOR, "  'users',\n", "  'users',\n  'user_roles',\n"),
        "still suppresses user_roles",
    ),
    (
        "missing generated table types only warn",
        CLEAN_WORKFLOW,
        _swap(CLEAN_VALIDATOR, "  hasErrors = true;\n", "  console.warn('missing');\n"),
        "treats missing generated table types as warnings",
    ),
    (
        "freshness step lives outside every job",
        _swap(
            CLEAN_WORKFLOW,
            "      - name: Verify generated types match migrations\n",
            "      - name: Verify generated types (renamed)\n",
        ),
        CLEAN_VALIDATOR,
        "freshness step is not inside any job",
    ),
    (
        "freshness gate shares the db:validate job",
        _swap(
            _swap(CLEAN_WORKFLOW, _VALIDATE_JOB, ""),
            f"        run: pnpm exec supabase db start {_WORKDIR}\n",
            f"        run: pnpm exec supabase db start {_WORKDIR}\n"
            "      - name: Validate schema consistency\n"
            "        run: pnpm --filter @brightpath/portal db:validate\n",
        ),
        CLEAN_VALIDATOR,
        "shares job 'generated-types-freshness' with db:validate",
    ),
    (
        "freshness job depends on another job",
        _swap(
            CLEAN_WORKFLOW,
            "  generated-types-freshness:\n",
            "  generated-types-freshness:\n    needs: validate-schema\n",
        ),
        CLEAN_VALIDATOR,
        "declares needs:",
    ),
    (
        "freshness step exits green before comparing",
        _swap(CLEAN_WORKFLOW, f"          {_REGEN}\n", f"          exit 0\n          {_REGEN}\n"),
        CLEAN_VALIDATOR,
        "reports success after generation changes types.ts",
    ),
    (
        "freshness step is red even on matching types",
        _swap(
            CLEAN_WORKFLOW,
            '            echo "::error::Supabase types are stale"\n            exit 1\n          fi\n',
            '            echo "::error::Supabase types are stale"\n            exit 1\n          fi\n'
            "          exit 1\n",
        ),
        CLEAN_VALIDATOR,
        "fails even when generated types match",
    ),
    (
        "freshness step passes vacuously on untracked types.ts",
        _swap(CLEAN_WORKFLOW, _UNTRACKED_GUARD, ""),
        CLEAN_VALIDATOR,
        "passes vacuously when types.ts is untracked",
    ),
    (
        "no job-private workdir is prepared",
        _swap(CLEAN_WORKFLOW, _PREPARE, "mkdir -p"),
        CLEAN_VALIDATOR,
        "does not prepare a job-private Supabase workdir",
    ),
    (
        "database started on the committed project id",
        _swap(CLEAN_WORKFLOW, f"pnpm exec supabase db start {_WORKDIR}\n",
              "pnpm exec supabase db start\n"),
        CLEAN_VALIDATOR,
        "runs the Supabase CLI without its workdir",
    ),
    (
        "types generated from the committed project id",
        _swap(CLEAN_WORKFLOW, _REGEN, f"pnpm exec supabase gen types typescript --local > {_TYPES}"),
        CLEAN_VALIDATOR,
        "does not regenerate the committed Supabase types",
    ),
    (
        "stack stop is not always()",
        _swap(CLEAN_WORKFLOW, "        if: always()\n", ""),
        CLEAN_VALIDATOR,
        "has no if: always() step",
    ),
    (
        "stack stop keeps volumes",
        _swap(CLEAN_WORKFLOW, f"        run: {_STOP}\n",
              f"        run: pnpm exec supabase stop {_WORKDIR}\n"),
        CLEAN_VALIDATOR,
        "has no if: always() step",
    ),
    (
        "types generated from a linked hosted project",
        _swap(CLEAN_WORKFLOW, _REGEN, _REGEN.replace("--local", "--linked")),
        CLEAN_VALIDATOR,
        "addresses a hosted Supabase target (--linked)",
    ),
    (
        "untracked types.ts rejected without naming the cause",
        _swap(CLEAN_WORKFLOW, "is not tracked by git", "is missing"),
        CLEAN_VALIDATOR,
        "without naming the cause",
    ),
]

CLEAN_CASES: list[tuple[str, str, str]] = [
    ("canonical workflow and validator", CLEAN_WORKFLOW, CLEAN_VALIDATOR),
    ("reordered jobs with commented needs:/db:validate", CLEAN_WORKFLOW_COMMENTED, CLEAN_VALIDATOR),
]


def _check_fixture(temp: Path, index: int, workflow: str, validator: str) -> list[str]:
    case_dir = temp / f"case-{index:02d}"
    (case_dir / ".github/workflows").mkdir(parents=True)
    (case_dir / "scripts").mkdir()
    workflow_path = case_dir / ".github/workflows/schema-validation.yml"
    validator_path = case_dir / "scripts/validate-schema.ts"
    workflow_path.write_text(workflow, encoding="utf-8")
    validator_path.write_text(validator, encoding="utf-8")
    return check(
        workflow_path.read_text(encoding="utf-8"),
        validator_path.read_text(encoding="utf-8"),
    )


def selftest() -> int:
    errors: list[str] = []
    with tempfile.TemporaryDirectory(prefix="brightpath-schema-selftest-") as temp:
        root = Path(temp)
        index = 0
        for name, workflow, validator in CLEAN_CASES:
            index += 1
            findings = _check_fixture(root, index, workflow, validator)
            if findings:
                errors.append(f"clean fixture '{name}' was rejected: {findings}")
        for name, workflow, validator, expected in HOSTILE_CASES:
            index += 1
            findings = _check_fixture(root, index, workflow, validator)
            if not any(expected in finding for finding in findings):
                errors.append(
                    f"hostile fixture '{name}' was not rejected for "
                    f"'{expected}' (findings: {findings})"
                )
    if errors:
        for error in errors:
            print(f"FAIL selftest: {error}", file=sys.stderr)
        print(f"{len(errors)} schema-validation guard selftest case(s) misclassified", file=sys.stderr)
        return 1
    print(
        "PASS: schema-validation guard selftest "
        f"({len(HOSTILE_CASES)} hostile fixtures rejected, "
        f"{len(CLEAN_CASES)} clean fixtures accepted)"
    )
    return 0


def main() -> int:
    if sys.argv[1:] == ["--selftest"]:
        return selftest()
    failures = check(
        read(".github/workflows/schema-validation.yml"),
        read("scripts/validate-schema.ts"),
    )
    if failures:
        for failure in failures:
            print(f"FAIL: {failure}", file=sys.stderr)
        print(
            f"{len(failures)} schema validation regression check(s) failed",
            file=sys.stderr,
        )
        return 1

    print("PASS: migration-derived Supabase types are a failing freshness gate")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
