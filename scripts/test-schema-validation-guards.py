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
            '  *"gen types typescript --local"*) printf %s '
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
            env=os.environ | {"PATH": f"{fake_bin}:{os.environ['PATH']}"},
            capture_output=True,
            text=True,
        )


def main() -> int:
    workflow = read(".github/workflows/schema-validation.yml")
    validator = read("scripts/validate-schema.ts")
    failures: list[str] = []

    if "pnpm exec supabase db start" not in workflow:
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
        "pnpm exec supabase gen types typescript --local > "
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
