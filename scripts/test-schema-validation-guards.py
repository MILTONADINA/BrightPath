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

    missing_types_block = validator.partition(
        "if (result.missingFromTypes.length > 0) {"
    )[2].partition("}")[0]
    if "hasErrors = true" not in missing_types_block:
        failures.append("schema validator treats missing generated table types as warnings")

    freshness_script = run_block(
        workflow, "Verify generated types match migrations"
    )
    if not freshness_script:
        failures.append("generated-type freshness step is missing or has no run block")
    else:
        with tempfile.TemporaryDirectory(prefix="brightpath-schema-guard-") as temp:
            fixture = Path(temp)
            types_file = (
                fixture
                / "apps/portal/src/integrations/supabase/types.ts"
            )
            types_file.parent.mkdir(parents=True)
            types_file.write_text("committed schema\n", encoding="utf-8")

            subprocess.run(["git", "init", "-q"], cwd=fixture, check=True)
            subprocess.run(["git", "add", "."], cwd=fixture, check=True)
            subprocess.run(
                [
                    "git",
                    "-c",
                    "user.name=BrightPath Test",
                    "-c",
                    "user.email=tests@brightpath.invalid",
                    "commit",
                    "-qm",
                    "fixture",
                ],
                cwd=fixture,
                check=True,
            )

            fake_bin = fixture / "fake-bin"
            fake_bin.mkdir()
            fake_pnpm = fake_bin / "pnpm"
            fake_pnpm.write_text(
                "#!/bin/sh\n"
                "set -eu\n"
                "case \"$*\" in\n"
                "  *\"gen types typescript --local\"*) printf 'generated schema\\n' > "
                "apps/portal/src/integrations/supabase/types.ts ;;\n"
                "  *) exit 0 ;;\n"
                "esac\n",
                encoding="utf-8",
            )
            fake_pnpm.chmod(0o755)

            result = subprocess.run(
                ["bash", "-c", freshness_script],
                cwd=fixture,
                env=os.environ | {"PATH": f"{fake_bin}:{os.environ['PATH']}"},
                capture_output=True,
                text=True,
            )
            if result.returncode == 0:
                failures.append(
                    "freshness step reports success after generation changes types.ts"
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
