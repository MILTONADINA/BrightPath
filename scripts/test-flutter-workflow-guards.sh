#!/usr/bin/env bash
# Regression guards for Flutter release/build workflow wiring.
set -uo pipefail

SCRIPT_DIR=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)

# INV-VERIFY-001 mutation proof (gate [22]). `--selftest` copies every input
# these guards read into an isolated fixture repository, runs THIS script
# against it, and requires: the intact fixture and benign variants pass, and
# each hostile fixture (one per guard) fails with that guard's own message.
# Any misclassification, or a mutation anchor that no longer matches exactly
# once, exits non-zero. The live tree is never modified.
if [ "${1:-}" = "--selftest" ]; then
  python3 - "$SCRIPT_DIR/.." "${BASH_SOURCE[0]}" <<'PY'
import concurrent.futures
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

repo = Path(sys.argv[1]).resolve()
guard_script = str(Path(sys.argv[2]).resolve())

CI = ".github/workflows/flutter-ci.yml"
IOS = ".github/workflows/ios-build.yml"
ANDROID = ".github/workflows/android-build.yml"
RELEASE = ".github/workflows/flutter-release.yml"
FVMRC = "apps/flutter/.fvmrc"
APP_LOCK = "apps/flutter/pubspec.lock"
SDK_LOCK = "packages/dart-sdk/mobile/pubspec.lock"
SDK_GEN = "scripts/mobile-dart-sdk.sh"
GATES = "scripts/ci-local-gates.sh"
KEYGEN = "scripts/generate-android-keystore.sh"
REF = "scripts/check-native-release-ref.sh"
APPROVAL = "scripts/check-native-release-approval.sh"
SPEC = "docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md"
INPUTS = [CI, IOS, ANDROID, RELEASE, FVMRC, APP_LOCK, SDK_LOCK, SDK_GEN, GATES,
          KEYGEN, REF, APPROVAL, SPEC]

library = [
    path for path in subprocess.run(
        ["git", "ls-files", "apps/flutter/lib"], cwd=repo, capture_output=True,
        text=True, check=True,
    ).stdout.split("\n") if path.endswith(".dart")
]
# Floor (INV-VERIFY-002): the exclusion-list guards resolve names against
# lib/; an empty copy would make them vacuous.
if len(library) < 50:
    print(f"FAIL: selftest found only {len(library)} Flutter libraries to copy")
    raise SystemExit(1)


def build_fixture(base: Path) -> Path:
    root = base / "repo"
    for path in INPUTS + library:
        target = root / path
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(repo / path, target)
    subprocess.run(["git", "init", "-q"], cwd=root, check=True)
    subprocess.run(["git", "add", APP_LOCK, SDK_LOCK], cwd=root, check=True)
    return root


# (path, old, new, replace_all). Without replace_all the anchor must occur
# exactly once, so a reflowed workflow fails the selftest instead of silently
# producing a mutation that changes nothing.
def edit(path, old, new, replace_all=False):
    return ("edit", path, old, new, replace_all)


def untrack(path):
    return ("untrack", path, None, None, False)


def write(path, text):
    return ("write", path, None, text, False)


ANALYZE = "      - name: Analyze\n        run: flutter analyze\n"
REJECT = [
    ("flutter-ci Analyze tolerates infos",
     edit(CI, "        run: flutter analyze\n", "        run: flutter analyze --no-fatal-infos\n"),
     r"flutter-ci\.yml: strict analysis: infos"),
    ("local mirror analyzer tolerates warnings",
     edit(GATES, "flutter analyze 2>&1)", "flutter analyze --no-fatal-warnings 2>&1)"),
     r"ci-local-gates\.sh: strict analysis: warnings"),
    ("release keystore decoded outside :app",
     edit(RELEASE, "> android/app/brightpath-release.jks", "> android/brightpath-release.jks"),
     r"flutter-release\.yml: decoded keystore must be written to android/app/"),
    ("key.properties names a non-module-relative keystore",
     edit(RELEASE, "storeFile=brightpath-release.jks", "storeFile=app/brightpath-release.jks"),
     r"flutter-release\.yml: key\.properties must name the keystore"),
    ("ios trigger drops the Dart SDK path",
     edit(IOS, "      - 'packages/dart-sdk/**'\n", "", True),
     r"ios-build\.yml: push trigger does not cover packages/dart-sdk/\*\*"),
    ("ios Analyze tolerates warnings",
     edit(IOS, ANALYZE, ANALYZE.replace("analyze\n", "analyze --no-fatal-warnings\n")),
     r"ios-build\.yml: strict analysis: warnings"),
    ("ios unsigned build continues on error",
     edit(IOS, "      - name: Build iOS release (unsigned)\n",
          "      - name: Build iOS release (unsigned)\n        continue-on-error: true\n"),
     r"ios-build\.yml: unsigned release build must not use continue-on-error"),
    ("ios native tests run every target",
     edit(IOS, "            -only-testing:RunnerTests \\\n", ""),
     r"ios-build\.yml: native gate must execute only the RunnerTests target"),
    ("ios artifact upload tolerates missing output",
     edit(IOS, "if-no-files-found: error", "if-no-files-found: warn"),
     r"ios-build\.yml: missing iOS output must fail artifact upload"),
    ("ios unit tests swallow the exit status after ';'",
     edit(IOS, "        run: flutter test --no-pub\n", "        run: flutter test --no-pub; true\n"),
     r"ios-build\.yml: failing Flutter unit/widget tests return success"),
    ("android trigger drops the app path",
     edit(ANDROID, "      - 'apps/flutter/**'\n", "", True),
     r"android-build\.yml: push trigger does not cover apps/flutter/\*\*"),
    ("android Analyze masks failure",
     edit(ANDROID, ANALYZE, ANALYZE.replace("analyze\n", "analyze || true\n")),
     r"android-build\.yml: Analyze must not mask Flutter's exit status"),
    ("Flutter version pin is a channel name",
     write(FVMRC, '{\n  "flutter": "stable"\n}\n'),
     r"apps/flutter/\.fvmrc: exact Flutter release is missing"),
    ("flutter-ci selects the master channel",
     edit(CI, "channel: 'stable'", "channel: 'master'"),
     r"flutter-ci\.yml: mutable Flutter master channel is forbidden"),
    ("android toolchain is not bound to .fvmrc",
     edit(ANDROID, "          flutter-version-file: apps/flutter/.fvmrc\n", ""),
     r"android-build\.yml: Flutter toolchain is not bound to apps/flutter/\.fvmrc"),
    ("release code generation drifts from the exact command",
     edit(RELEASE, "run: dart run build_runner build\n", "run: dart run build_runner build || true\n"),
     r"flutter-release\.yml: Generate code \(Drift, Freezed, Riverpod\) must run the current build_runner command exactly"),
    ("mobile SDK generator ignores its lockfile",
     edit(SDK_GEN, "dart pub get --enforce-lockfile", "dart pub get"),
     r"mobile-dart-sdk\.sh: generated dependencies are not enforced by pubspec\.lock"),
    ("mobile SDK lockfile is untracked",
     untrack(SDK_LOCK),
     r"mobile Dart SDK: pubspec\.lock is not tracked"),
    ("flutter-ci paths drop openapitools.json",
     edit(CI, "      - 'openapitools.json'\n", "", True),
     r"flutter-ci\.yml: push paths must include openapitools\.json"),
    ("mobile SDK freshness check masked",
     edit(CI, "run: bash scripts/mobile-dart-sdk.sh --check\n",
          "run: bash scripts/mobile-dart-sdk.sh --check || true\n"),
     r"flutter-ci\.yml: generated mobile OpenAPI freshness check must fail closed"),
    ("legacy contract check skips regeneration",
     edit(CI, "          bash packages/dart-sdk/tool/regenerate_contract_apis.sh --check\n", ""),
     r"flutter-ci\.yml: complete legacy OpenAPI check must run bash packages/dart-sdk/tool/regenerate_contract_apis\.sh --check"),
    ("coverage tests masked",
     edit(CI, "run: flutter test --no-pub --coverage\n", "run: flutter test --no-pub --coverage || true\n"),
     r"flutter-ci\.yml: Flutter coverage tests must fail closed"),
    ("coverage surface step removed",
     edit(CI, "- name: Generate the coverage surface (real denominator)\n",
          "- name: Generate coverage helpers\n"),
     r"flutter-ci\.yml: nothing loads every lib/ library before the coverage run"),
    ("coverage floor excludes every *l10n* file",
     edit(CI, r"$0 ~ /[\/\\]l10n[\/\\]app_localizations[^\/\\]*\.dart$/", r"$0 ~ /l10n/"),
     r"flutter-ci\.yml: hand-written \*_l10n\.dart code is excluded"),
    ("coverage floor keeps a stale generated exclusion",
     edit(CI, r"gen = ($0 ~ /\.g\.dart$/", r"gen = ($0 ~ /\.g\.dart$/ || $0 ~ /\.freezed\.dart$/"),
     r"flutter-ci\.yml: stale/overbroad generated exclusion remains: \\\.freezed\\\.dart\$"),
    ("coverage floor exempts a source that does not exist",
     edit(CI, "|tables|", "|tables|retired_widget|"),
     r"flutter-ci\.yml: unreachable exclusion retired_widget\.dart resolves to no source"),
    ("release AAB reuses dev plugin wiring",
     edit(CI, "run: flutter build appbundle --release\n", "run: flutter build appbundle --release --no-pub\n"),
     r"flutter-ci\.yml: release AAB must regenerate production plugin wiring"),
    ("release AAB lacks the non-publishable opt-in",
     edit(CI, "          BRIGHTPATH_ALLOW_NON_PUBLISHABLE_RELEASE: 'true'\n", ""),
     r"flutter-ci\.yml: release AAB compile check must explicitly opt into"),
    ("app lockfile is untracked",
     untrack(APP_LOCK),
     r"Flutter app: pubspec\.lock is not tracked"),
    ("keystore generator writes outside :app",
     edit(KEYGEN, 'KEYSTORE_DIR="$ANDROID_DIR/app"', 'KEYSTORE_DIR="$ANDROID_DIR"'),
     r"generated keystore is not in android/app/"),
    ("release-guard checkout is shallow",
     edit(RELEASE, "          fetch-depth: 0\n\n      - name: Require release from main history",
          "          fetch-depth: 1\n\n      - name: Require release from main history"),
     r"release-guard checkout must be full-history"),
    ("release-guard step may be skipped",
     edit(RELEASE, "      - name: Require approved native release profile\n",
          "      - name: Require approved native release profile\n        continue-on-error: true\n"),
     r"release-guard steps must be unconditional"),
    ("publishing job does not need release-guard",
     edit(RELEASE, "    name: Build Android AAB + APK\n    needs: release-guard\n",
          "    name: Build Android AAB + APK\n"),
     r"job build-android does not declare needs: release-guard"),
    ("approval check accepts a pending record",
     edit(APPROVAL, 'if data.get("status") != "approved":',
          'if data.get("status") not in ("approved", "pending"):'),
     r"check-native-release-approval\.sh: case 'pending status' exit 0"),
    ("approval check does not resolve custody evidence",
     edit(APPROVAL, 'if isinstance(adr, str) and re.fullmatch(r"ADR-[0-9]{3}", adr):',
          'if False and isinstance(adr, str) and re.fullmatch(r"ADR-[0-9]{3}", adr):'),
     r"check-native-release-approval\.sh: case 'missing ADR file' exit 0"),
    ("approval check trusts the record over Proposed ADR status",
     edit(APPROVAL, 're.match(r"Accepted(?:$|[\\s;,.:])", first_status(text))', 'True'),
     r"check-native-release-approval\.sh: case 'Proposed ADR file' exit 0"),
    ("approval check accepts an unrelated ADR without the custody marker",
     edit(APPROVAL, 'CUSTODY_MARKER.search(text)', 'True'),
     r"check-native-release-approval\.sh: case 'markerless ADR file' exit 0"),
    ("approval check resolves the wrong ADR id",
     edit(APPROVAL, 're.fullmatch(re.escape(adr) + r"-.+\\.md", path.name)',
          're.fullmatch(r"ADR-[0-9]{3}-.+\\.md", path.name)'),
     r"check-native-release-approval\.sh: case 'wrong ADR id in record' exit 0"),
    ("ref check accepts a tag off main history",
     edit(REF, '    echo "::error::Tag commit ${sha} is not an ancestor of origin/main; '
               'native releases publish only from reviewed main history."\n    exit 1\n',
          '    exit 0\n'),
     r"check-native-release-ref\.sh: GITHUB_REF='refs/tags/v1\.0\.1'"),
    ("INV-VERIFY-082 clause is gone",
     edit(SPEC, "### INV-VERIFY-082 — ", "### INV-VERIFY-082-retired — "),
     r"INV-VERIFY-082 clause is missing"),
]

# Benign variants: equivalent YAML/pin spellings a guard must not reject.
ACCEPT = [
    ("intact fixture", None),
    ("unquoted stable channel", edit(CI, "channel: 'stable'", "channel: stable")),
    ("quoted single-line run value",
     edit(IOS, "        run: flutter test --no-pub\n", "        run: 'flutter test --no-pub'\n")),
    ("different exact Flutter release", write(FVMRC, '{\n  "flutter": "3.99.0"\n}\n')),
]


def apply(root: Path, mutation) -> str | None:
    kind, path, old, new, replace_all = mutation
    target = root / path
    if kind == "untrack":
        subprocess.run(["git", "rm", "-q", "--cached", path], cwd=root, check=True)
        return None
    if kind == "write":
        target.write_text(new)
        return None
    text = target.read_text()
    count = text.count(old)
    if count == 0 or (count != 1 and not replace_all):
        return f"mutation anchor occurs {count} times in {path}: {old!r}"
    target.write_text(text.replace(old, new))
    return None


def run_case(label, mutation, expect_pass, pattern=None):
    with tempfile.TemporaryDirectory(prefix="brightpath-fwg-selftest-") as temp:
        root = build_fixture(Path(temp))
        if mutation is not None:
            problem = apply(root, mutation)
            if problem:
                return f"{label}: {problem}"
        result = subprocess.run(
            ["bash", guard_script, str(root)], cwd=root, capture_output=True, text=True,
            env=os.environ | {"PYTHONDONTWRITEBYTECODE": "1"},
        )
        output = result.stdout + result.stderr
        if expect_pass:
            if result.returncode != 0 or "PASS: Flutter workflow failure and trigger guards" not in output:
                return f"{label}: clean fixture rejected (exit {result.returncode}):\n{output[-1500:]}"
            return None
        if result.returncode == 0:
            return f"{label}: hostile fixture ACCEPTED (exit 0)"
        if not re.search(pattern, output):
            return f"{label}: rejected, but not by its guard /{pattern}/:\n{output[-1500:]}"
        return None


jobs = [(label, mutation, True, None) for label, mutation in ACCEPT]
jobs += [(label, mutation, False, pattern) for label, mutation, pattern in REJECT]
with concurrent.futures.ThreadPoolExecutor(max_workers=min(3, os.cpu_count() or 2)) as pool:
    results = list(pool.map(lambda job: (job[0], job[2], run_case(*job)), jobs))

failures = 0
for label, expect_pass, problem in results:
    if problem:
        failures += 1
        print(f"FAIL: selftest {problem}")
    else:
        print(f"ok: {'accept' if expect_pass else 'reject'}: {label}")
print(f"selftest cases: {len(ACCEPT)} accept, {len(REJECT)} reject, {failures} misclassified")
raise SystemExit(1 if failures else 0)
PY
  exit $?
fi

REPO_ROOT=${1:-"$(cd -- "$SCRIPT_DIR/.." && pwd)"}
STATUS=0

python3 - "$REPO_ROOT" <<'PY' || STATUS=1
from pathlib import Path
import json
import os
import re
import subprocess
import sys
import tempfile

root = Path(sys.argv[1])
failures: list[str] = []


def read(relative_path: str) -> str:
    path = root / relative_path
    if not path.is_file():
        failures.append(f"{relative_path}: file is missing")
        return ""
    return path.read_text()


def indented_block(text: str, marker: str, indent: int) -> str:
    lines = text.splitlines()
    try:
        start = lines.index(marker)
    except ValueError:
        return ""

    block = [lines[start]]
    for line in lines[start + 1 :]:
        if line.strip() and len(line) - len(line.lstrip()) <= indent:
            break
        block.append(line)
    return "\n".join(block)


def run_script(step: str) -> str:
    lines = step.splitlines()
    for start, line in enumerate(lines):
        match = re.match(r"^(\s*)run:\s*(.*?)\s*$", line)
        if not match:
            continue

        run_indent = len(match.group(1))
        value = match.group(2)
        if value not in ("|", "|-", "|+", ">", ">-", ">+"):
            if (
                len(value) >= 2
                and value[0] == value[-1]
                and value[0] in ("'", '"')
            ):
                return value[1:-1]
            return value

        body: list[str] = []
        body_indent: int | None = None
        for body_line in lines[start + 1 :]:
            current_indent = len(body_line) - len(body_line.lstrip())
            if body_line.strip() and current_indent <= run_indent:
                break
            if body_line.strip() and body_indent is None:
                body_indent = current_indent
            if body_indent is None:
                body.append("")
            else:
                body.append(body_line[body_indent:])
        return "\n".join(body)
    return ""


def masks_failure(script: str) -> bool:
    # Whitespace is optional around Bash control operators (`false||true`).
    return "||" in script


def executable(path: Path, body: str) -> None:
    path.write_text(body)
    path.chmod(0o755)


def require_failing_flutter_step(
    workflow_name: str,
    workflow: str,
    step_name: str,
    required_command: str,
) -> None:
    step = indented_block(workflow, f"      - name: {step_name}", 6)
    script = run_script(step)
    if required_command not in script:
        failures.append(
            f"{workflow_name}: {step_name} must run {required_command}"
        )
        return
    if "continue-on-error:" in step or masks_failure(script):
        failures.append(
            f"{workflow_name}: {step_name} must not mask Flutter's exit status"
        )
        return

    with tempfile.TemporaryDirectory(
        prefix=f"brightpath-{workflow_name}-{step_name}-"
    ) as temp:
        fake_bin = Path(temp) / "bin"
        fake_bin.mkdir()
        executable(fake_bin / "flutter", "#!/bin/sh\nexit 53\n")
        result = subprocess.run(
            ["/bin/bash", "-c", script],
            cwd=root / "apps/flutter",
            env=os.environ | {"PATH": f"{fake_bin}:{os.environ['PATH']}"},
            capture_output=True,
            text=True,
        )
        if result.returncode == 0:
            failures.append(
                f"{workflow_name}: failing {step_name} command returns success"
            )


def require_failing_codegen_step(workflow_name: str, workflow: str) -> None:
    step_name = "Generate code (Drift, Freezed, Riverpod)"
    step = indented_block(workflow, f"      - name: {step_name}", 6)
    script = run_script(step)
    if script.strip() != "dart run build_runner build":
        failures.append(
            f"{workflow_name}: {step_name} must run the current build_runner command exactly"
        )
        return
    if "continue-on-error:" in step or masks_failure(script):
        failures.append(
            f"{workflow_name}: {step_name} must not mask code-generation failure"
        )
        return

    with tempfile.TemporaryDirectory(prefix=f"brightpath-{workflow_name}-codegen-") as temp:
        fake_bin = Path(temp) / "bin"
        fake_bin.mkdir()
        executable(fake_bin / "dart", "#!/bin/sh\nexit 59\n")
        result = subprocess.run(
            ["/bin/bash", "-c", script],
            cwd=root / "apps/flutter",
            env=os.environ | {"PATH": f"{fake_bin}:{os.environ['PATH']}"},
            capture_output=True,
            text=True,
        )
        if result.returncode == 0:
            failures.append(
                f"{workflow_name}: failing {step_name} command returns success"
            )


def strict_analysis_issues(script: str, cwd: Path) -> list[str]:
    """Execute the real shell step against the analyzer's severity contract."""
    issues: list[str] = []
    with tempfile.TemporaryDirectory(prefix="brightpath-strict-analyzer-") as temp:
        fake_bin = Path(temp) / "bin"
        fake_bin.mkdir()
        marker = Path(temp) / "analyzer-called"
        executable(
            fake_bin / "flutter",
            "#!/usr/bin/env python3\n"
            "import os, sys\n"
            "from pathlib import Path\n"
            "if sys.argv[1:2] != ['analyze']: raise SystemExit(97)\n"
            "Path(os.environ['ANALYZER_PROBE_MARKER']).touch()\n"
            "severity = os.environ['ANALYZER_PROBE_SEVERITY']\n"
            "if severity == 'clean': raise SystemExit(0)\n"
            "if severity != 'crash' and '--no-fatal-' + severity in sys.argv:\n"
            "    raise SystemExit(0)\n"
            "raise SystemExit(53)\n",
        )
        for severity in ("clean", "infos", "warnings", "crash"):
            marker.unlink(missing_ok=True)
            result = subprocess.run(
                ["/bin/bash", "-c", script],
                cwd=cwd,
                env=os.environ | {
                    "PATH": f"{fake_bin}:{os.environ['PATH']}",
                    "ANALYZER_PROBE_MARKER": str(marker),
                    "ANALYZER_PROBE_SEVERITY": severity,
                },
                capture_output=True,
                text=True,
            )
            if not marker.is_file():
                issues.append(f"{severity}: analyzer never ran")
            elif (result.returncode == 0) != (severity == "clean"):
                issues.append(f"{severity}: wrong analyzer gate status {result.returncode}")
    return issues


# These are executable mutations, not an assertion that the desired command
# text exists. A stub that always fails must not satisfy the clean case either.
analysis_cwd = root / "apps/flutter"
if strict_analysis_issues("flutter analyze", analysis_cwd):
    failures.append("strict analyzer guard rejects an intact command")
for mutant in (
    "flutter analyze --no-fatal-infos",
    "flutter analyze --no-fatal-warnings",
    "flutter analyze || true",
    "flutter analyze; true",
    "echo 'flutter analyze'",
    "exit 1",
):
    if not strict_analysis_issues(mutant, analysis_cwd):
        failures.append(f"strict analyzer guard accepts mutant: {mutant}")

for workflow_name in ("flutter-ci.yml", "ios-build.yml", "android-build.yml"):
    workflow = read(f".github/workflows/{workflow_name}")
    step = indented_block(workflow, "      - name: Analyze", 6)
    if "continue-on-error:" in step:
        failures.append(f"{workflow_name}: analysis must not continue on error")
    for issue in strict_analysis_issues(run_script(step), analysis_cwd):
        failures.append(f"{workflow_name}: strict analysis: {issue}")

local_mirror = read("scripts/ci-local-gates.sh")
local_analysis = re.search(
    r"^  FLUTTER_ANALYZE_OUT=.*?(?=^  FLUTTER_TEST_OUT=)",
    local_mirror,
    re.MULTILINE | re.DOTALL,
)
if not local_analysis:
    failures.append("ci-local-gates.sh: analyzer gate cannot be located")
else:
    for issue in strict_analysis_issues(
        'fail=0\n' + local_analysis.group() + '\nexit "$fail"', root,
    ):
        failures.append(f"ci-local-gates.sh: strict analysis: {issue}")


release = read(".github/workflows/flutter-release.yml")
if not re.search(
    r">\s*android/app/brightpath-release\.jks(?:\s|$)",
    release,
):
    failures.append(
        "flutter-release.yml: decoded keystore must be written to android/app/, "
        "where the :app Gradle module resolves storeFile"
    )
if "storeFile=brightpath-release.jks" not in release:
    failures.append(
        "flutter-release.yml: key.properties must name the keystore relative "
        "to the :app Gradle module"
    )

ios = read(".github/workflows/ios-build.yml")
for event in ("push", "pull_request"):
    trigger = indented_block(ios, f"  {event}:", 2)
    if not trigger:
        failures.append(f"ios-build.yml: {event} trigger is missing")
        continue
    for required_path in (
        "apps/flutter/**",
        "packages/dart-sdk/**",
        ".github/workflows/ios-build.yml",
    ):
        if required_path not in trigger:
            failures.append(
                f"ios-build.yml: {event} trigger does not cover {required_path}"
            )

require_failing_flutter_step(
    "ios-build.yml",
    ios,
    "Analyze",
    "flutter analyze",
)

ios_build = indented_block(
    ios, "      - name: Build iOS release (unsigned)", 6
)
if not ios_build:
    failures.append("ios-build.yml: unsigned release build step is missing")
else:
    if "flutter build ios" not in ios_build:
        failures.append(
            "ios-build.yml: unsigned release gate does not compile the iOS app"
        )
    if "continue-on-error:" in ios_build:
        failures.append(
            "ios-build.yml: unsigned release build must not use continue-on-error"
        )
    ios_run_script = run_script(ios_build)
    if masks_failure(ios_run_script):
        failures.append(
            "ios-build.yml: unsigned release build must not mask flutter's exit status"
        )
    if ios_run_script:
        with tempfile.TemporaryDirectory(prefix="brightpath-ios-guard-") as temp:
            fake_bin = Path(temp) / "bin"
            fake_bin.mkdir()
            fake_flutter = fake_bin / "flutter"
            executable(fake_flutter, "#!/bin/sh\nexit 29\n")
            result = subprocess.run(
                ["/bin/bash", "-c", ios_run_script],
                env=os.environ
                | {
                    "PATH": f"{fake_bin}:{os.environ['PATH']}",
                    "SUPABASE_URL": "https://fixture.invalid",
                    "SUPABASE_ANON_KEY": "fixture",
                    "API_BASE_URL": "https://fixture.invalid/api/v1",
                },
                capture_output=True,
                text=True,
            )
            if result.returncode == 0:
                failures.append(
                    "ios-build.yml: a failing flutter compiler still returns success"
                )

ios_native_tests = indented_block(
    ios, "      - name: Run native iOS unit tests", 6
)
if not ios_native_tests:
    failures.append("ios-build.yml: native RunnerTests step is missing")
else:
    ios_native_script = run_script(ios_native_tests)
    if (
        "xcodebuild" not in ios_native_script
        or "-only-testing:RunnerTests" not in ios_native_script
    ):
        failures.append(
            "ios-build.yml: native gate must execute only the RunnerTests target"
        )
    if (
        "continue-on-error:" in ios_native_tests
        or masks_failure(ios_native_script)
    ):
        failures.append(
            "ios-build.yml: native RunnerTests gate must fail closed"
        )
    if ios_native_script:
        with tempfile.TemporaryDirectory(
            prefix="brightpath-ios-native-guard-"
        ) as temp:
            fake_bin = Path(temp) / "bin"
            fake_bin.mkdir()
            executable(fake_bin / "pod", "#!/bin/sh\nexit 0\n")
            executable(
                fake_bin / "xcrun",
                "#!/bin/sh\n"
                "if [ \"${1:-}\" = simctl ]; then\n"
                "  echo 'iPhone 16 (11111111-1111-4111-8111-111111111111) (Shutdown)'\n"
                "fi\n"
                "exit 0\n",
            )
            executable(fake_bin / "xcodebuild", "#!/bin/sh\nexit 37\n")
            result = subprocess.run(
                ["/bin/bash", "-c", ios_native_script],
                cwd=root / "apps/flutter",
                env=os.environ
                | {"PATH": f"{fake_bin}:{os.environ['PATH']}"},
                capture_output=True,
                text=True,
            )
            if result.returncode == 0:
                failures.append(
                    "ios-build.yml: failing native RunnerTests still return success"
                )

ios_upload = indented_block(
    ios, "      - name: Upload iOS build artifact", 6
)
if "if-no-files-found: error" not in ios_upload:
    failures.append(
        "ios-build.yml: missing iOS output must fail artifact upload"
    )

ios_flutter_tests = indented_block(
    ios, "      - name: Run unit & widget tests", 6
)
ios_flutter_test_script = run_script(ios_flutter_tests)
if "flutter test --no-pub" not in ios_flutter_test_script:
    failures.append("ios-build.yml: Flutter unit/widget test step is missing")
elif (
    "continue-on-error:" in ios_flutter_tests
    or masks_failure(ios_flutter_test_script)
):
    failures.append("ios-build.yml: Flutter unit/widget tests must fail closed")
else:
    with tempfile.TemporaryDirectory(
        prefix="brightpath-ios-flutter-test-guard-"
    ) as temp:
        fake_bin = Path(temp) / "bin"
        fake_bin.mkdir()
        executable(fake_bin / "flutter", "#!/bin/sh\nexit 43\n")
        result = subprocess.run(
            ["/bin/bash", "-c", ios_flutter_test_script],
            cwd=root / "apps/flutter",
            env=os.environ | {"PATH": f"{fake_bin}:{os.environ['PATH']}"},
            capture_output=True,
            text=True,
        )
        if result.returncode == 0:
            failures.append(
                "ios-build.yml: failing Flutter unit/widget tests return success"
            )

flutter_ci = read(".github/workflows/flutter-ci.yml")
android = read(".github/workflows/android-build.yml")
for event in ("push", "pull_request"):
    trigger = indented_block(android, f"  {event}:", 2)
    if not trigger:
        failures.append(f"android-build.yml: {event} trigger is missing")
        continue
    for required_path in (
        "apps/flutter/**",
        "packages/dart-sdk/**",
        ".github/workflows/android-build.yml",
    ):
        if required_path not in trigger:
            failures.append(
                f"android-build.yml: {event} trigger does not cover {required_path}"
            )

require_failing_flutter_step(
    "android-build.yml",
    android,
    "Analyze",
    "flutter analyze",
)

flutter_version_file = read("apps/flutter/.fvmrc")
try:
    pinned_flutter_version = json.loads(flutter_version_file).get("flutter", "")
except json.JSONDecodeError:
    pinned_flutter_version = ""
if not re.fullmatch(r"\d+\.\d+\.\d+", pinned_flutter_version):
    failures.append("apps/flutter/.fvmrc: exact Flutter release is missing")

for workflow_name, workflow_text in (
    ("flutter-ci.yml", flutter_ci),
    ("ios-build.yml", ios),
    ("android-build.yml", android),
    ("flutter-release.yml", release),
):
    if "channel: master" in workflow_text or "channel: 'master'" in workflow_text:
        failures.append(f"{workflow_name}: mutable Flutter master channel is forbidden")
    if "channel: stable" not in workflow_text and "channel: 'stable'" not in workflow_text:
        failures.append(f"{workflow_name}: Flutter stable channel is not selected")
    if "flutter-version-file: apps/flutter/.fvmrc" not in workflow_text:
        failures.append(
            f"{workflow_name}: Flutter toolchain is not bound to apps/flutter/.fvmrc"
        )
    require_failing_codegen_step(workflow_name, workflow_text)

sdk_generator = read("scripts/mobile-dart-sdk.sh")
mobile_sdk_lock = root / "packages/dart-sdk/mobile/pubspec.lock"
if not mobile_sdk_lock.is_file() or mobile_sdk_lock.stat().st_size == 0:
    failures.append("mobile Dart SDK: committed pubspec.lock is missing")
elif subprocess.run(
    ["git", "ls-files", "--error-unmatch", "packages/dart-sdk/mobile/pubspec.lock"],
    cwd=root,
    capture_output=True,
).returncode != 0:
    failures.append("mobile Dart SDK: pubspec.lock is not tracked")
if "dart pub get --enforce-lockfile" not in sdk_generator:
    failures.append(
        "mobile-dart-sdk.sh: generated dependencies are not enforced by pubspec.lock"
    )
if re.search(r"--exclude=pubspec\.lock", sdk_generator):
    failures.append(
        "mobile-dart-sdk.sh: pubspec.lock must be part of the generated contract"
    )

for event in ("push", "pull_request"):
    trigger = indented_block(flutter_ci, f"  {event}:", 2)
    for required_path in (
        "backend/openapi.json",
        "openapitools.json",
        "packages/dart-sdk/**",
        "scripts/mobile-dart-sdk.sh",
        "scripts/mobile-dart-sdk/**",
        ".github/workflows/flutter-ci.yml",
    ):
        if required_path not in trigger:
            failures.append(
                f"flutter-ci.yml: {event} paths must include {required_path}"
            )

sdk_freshness = indented_block(
    flutter_ci, "      - name: Verify generated mobile OpenAPI contract is fresh", 6
)
sdk_freshness_script = run_script(sdk_freshness)
if "bash scripts/mobile-dart-sdk.sh --check" not in sdk_freshness_script:
    failures.append(
        "flutter-ci.yml: generated mobile OpenAPI freshness check is missing"
    )
if (
    "continue-on-error:" in sdk_freshness
    or masks_failure(sdk_freshness_script)
):
    failures.append(
        "flutter-ci.yml: generated mobile OpenAPI freshness check must fail closed"
    )
if sdk_freshness_script:
    with tempfile.TemporaryDirectory(
        prefix="brightpath-mobile-sdk-guard-"
    ) as temp:
        fake_bin = Path(temp) / "bin"
        fake_bin.mkdir()
        executable(fake_bin / "bash", "#!/bin/sh\nexit 41\n")
        result = subprocess.run(
            ["/bin/bash", "-c", sdk_freshness_script],
            cwd=root,
            env=os.environ | {"PATH": f"{fake_bin}:{os.environ['PATH']}"},
            capture_output=True,
            text=True,
        )
        if result.returncode == 0:
            failures.append(
                "flutter-ci.yml: failing generated-contract check returns success"
            )

legacy_sdk_freshness = indented_block(
    flutter_ci, "      - name: Verify complete legacy OpenAPI contract is fresh", 6
)
legacy_sdk_script = run_script(legacy_sdk_freshness)
for required_command in (
    "node --test packages/dart-sdk/tool/contract_surface.test.mjs",
    "bash packages/dart-sdk/tool/regenerate_contract_apis.sh --check",
):
    if required_command not in legacy_sdk_script:
        failures.append(
            f"flutter-ci.yml: complete legacy OpenAPI check must run {required_command}"
        )
if (
    "continue-on-error:" in legacy_sdk_freshness
    or masks_failure(legacy_sdk_script)
):
    failures.append(
        "flutter-ci.yml: complete legacy OpenAPI freshness check must fail closed"
    )
if legacy_sdk_script:
    with tempfile.TemporaryDirectory(
        prefix="brightpath-legacy-sdk-guard-"
    ) as temp:
        fake_bin = Path(temp) / "bin"
        fake_bin.mkdir()
        executable(fake_bin / "node", "#!/bin/sh\nexit 43\n")
        result = subprocess.run(
            ["/bin/bash", "-c", legacy_sdk_script],
            cwd=root,
            env=os.environ | {"PATH": f"{fake_bin}:{os.environ['PATH']}"},
            capture_output=True,
            text=True,
        )
        if result.returncode == 0:
            failures.append(
                "flutter-ci.yml: failing complete legacy contract check returns success"
            )

flutter_tests = indented_block(
    flutter_ci, "      - name: Test with coverage", 6
)
flutter_test_script = run_script(flutter_tests)
if "flutter test --no-pub --coverage" not in flutter_test_script:
    failures.append("flutter-ci.yml: Flutter coverage test step is missing")
elif (
    "continue-on-error:" in flutter_tests
    or masks_failure(flutter_test_script)
):
    failures.append("flutter-ci.yml: Flutter coverage tests must fail closed")
else:
    with tempfile.TemporaryDirectory(
        prefix="brightpath-flutter-test-guard-"
    ) as temp:
        fake_bin = Path(temp) / "bin"
        fake_bin.mkdir()
        executable(fake_bin / "flutter", "#!/bin/sh\nexit 47\n")
        result = subprocess.run(
            ["/bin/bash", "-c", flutter_test_script],
            cwd=root / "apps/flutter",
            env=os.environ | {"PATH": f"{fake_bin}:{os.environ['PATH']}"},
            capture_output=True,
            text=True,
        )
        if result.returncode == 0:
            failures.append(
                "flutter-ci.yml: failing Flutter coverage tests return success"
            )

# `flutter test --coverage` writes an lcov record only for libraries some test
# imported, so a file nothing imports is absent from lcov.info and the 90% floor
# divides by a denominator that shrinks as untested code lands. The workflow
# closes that by generating a test which imports every library under lib/; these
# guards run that generator against a fixture tree and check it really covers
# the whole surface.
coverage_surface_name = "Generate the coverage surface (real denominator)"
coverage_surface = indented_block(
    flutter_ci, f"      - name: {coverage_surface_name}", 6
)
coverage_surface_script = run_script(coverage_surface)
if not coverage_surface_script:
    failures.append(
        "flutter-ci.yml: nothing loads every lib/ library before the coverage "
        "run, so untested files stay out of lcov.info and the coverage floor "
        "cannot fail when untested code is added"
    )
else:
    if "continue-on-error:" in coverage_surface or masks_failure(
        coverage_surface_script
    ):
        failures.append(
            "flutter-ci.yml: coverage surface generation must fail closed"
        )
    if flutter_ci.index(f"- name: {coverage_surface_name}") > flutter_ci.index(
        "- name: Test with coverage"
    ):
        failures.append(
            "flutter-ci.yml: the coverage surface must be generated before the "
            "coverage run, or the generated test never executes"
        )

    with tempfile.TemporaryDirectory(
        prefix="brightpath-coverage-surface-"
    ) as temp:
        fixture = Path(temp) / "app"
        (fixture / "lib" / "nested").mkdir(parents=True)
        (fixture / "lib" / "split").mkdir(parents=True)
        (fixture / "test").mkdir()
        (fixture / "pubspec.yaml").write_text("name: brightpath\n")
        # Imported by a test today.
        (fixture / "lib" / "covered.dart").write_text("int one() => 1;\n")
        # The regression: a library no test mentions.
        (fixture / "lib" / "nested" / "untested.dart").write_text(
            "int two() => 2;\n"
        )
        # A part file cannot be imported; it loads with its owning library.
        (fixture / "lib" / "split" / "owner.dart").write_text(
            "part 'piece.dart';\n\nint three() => 3;\n"
        )
        (fixture / "lib" / "split" / "piece.dart").write_text(
            "part of 'owner.dart';\n\nint four() => 4;\n"
        )
        result = subprocess.run(
            ["/bin/bash", "-c", coverage_surface_script],
            cwd=fixture,
            capture_output=True,
            text=True,
        )
        generated = sorted((fixture / "test").glob("*_test.dart"))
        if result.returncode != 0 or not generated:
            failures.append(
                "flutter-ci.yml: coverage surface generator produced no test "
                f"file (exit {result.returncode}): {result.stderr.strip()}"
            )
        else:
            body = generated[0].read_text()
            imported = set(
                re.findall(
                    r"^import 'package:brightpath/([^']+)'", body, re.MULTILINE
                )
            )
            expected_imports = {
                "covered.dart",
                "nested/untested.dart",
                "split/owner.dart",
            }
            if imported != expected_imports:
                failures.append(
                    "flutter-ci.yml: coverage surface imports "
                    f"{sorted(imported)} but every non-part library under lib/ "
                    f"must be loaded: {sorted(expected_imports)}"
                )
            if "void main()" not in body or "test(" not in body:
                failures.append(
                    "flutter-ci.yml: the generated coverage surface is not a "
                    "runnable test, so flutter test never loads those libraries"
                )

    # A generator that silently emits nothing would restore the original hole,
    # so an empty surface has to be an error rather than a green step.
    with tempfile.TemporaryDirectory(
        prefix="brightpath-coverage-surface-empty-"
    ) as temp:
        empty = Path(temp) / "app"
        (empty / "lib").mkdir(parents=True)
        (empty / "test").mkdir()
        (empty / "pubspec.yaml").write_text("name: brightpath\n")
        result = subprocess.run(
            ["/bin/bash", "-c", coverage_surface_script],
            cwd=empty,
            capture_output=True,
            text=True,
        )
        if result.returncode == 0:
            failures.append(
                "flutter-ci.yml: coverage surface generator reports success "
                "with no library imported"
            )

# The coverage floor must exclude only generated gen-l10n output, not every
# hand-written file whose name happens to contain "l10n". It must also keep no
# stale exemption whose named source has disappeared: an exclusion list is a
# contract over concrete files, not historical prose.
coverage_floor_name = "Enforce coverage floor (no-regression guard)"
coverage_floor = indented_block(
    flutter_ci, f"      - name: {coverage_floor_name}", 6
)
coverage_floor_script = run_script(coverage_floor)
if not coverage_floor_script:
    failures.append("flutter-ci.yml: coverage-floor script is missing")
else:
    if "continue-on-error:" in coverage_floor or re.search(
        r"(?:^|\n)\s*[^#\n]+\|\|\s*(?:true|echo)\b", coverage_floor_script
    ):
        failures.append("flutter-ci.yml: coverage floor must fail closed")

    with tempfile.TemporaryDirectory(prefix="brightpath-flutter-l10n-floor-") as temp:
        fixture = Path(temp)
        (fixture / "coverage").mkdir()
        # Ordinary code is exactly 90%; generated localization output is
        # uncovered and must be excluded. The hand-written invoice helper is
        # also uncovered and MUST lower the denominator/result below 90%.
        (fixture / "coverage" / "lcov.info").write_text(
            "SF:lib/ordinary.dart\nLF:10\nLH:9\nend_of_record\n"
            "SF:lib/l10n/app_localizations_en.dart\nLF:100\nLH:0\nend_of_record\n"
            "SF:lib/features/payments/invoice_status_l10n.dart\nLF:10\nLH:0\nend_of_record\n"
        )
        result = subprocess.run(
            ["/bin/bash", "-c", coverage_floor_script],
            cwd=fixture,
            capture_output=True,
            text=True,
        )
        if result.returncode == 0:
            failures.append(
                "flutter-ci.yml: hand-written *_l10n.dart code is excluded from "
                "the coverage denominator"
            )

    stale_generated_patterns = [
        "/l10n/",
        r"\.config\.dart$",
        r"\.gr\.dart$",
        r"\.freezed\.dart$",
    ]
    for stale in stale_generated_patterns:
        if stale in coverage_floor_script:
            failures.append(
                f"flutter-ci.yml: stale/overbroad generated exclusion remains: {stale}"
            )

    # Parse every AWK generated-file alternative and bind it to a concrete
    # output in the current corpus. Ignored build_runner output is represented
    # by its checked-in `part '...g.dart'` declaration, so this also works in a
    # clean checkout before generation runs. A new dead suffix cannot become a
    # permanent exemption merely by avoiding the historical deny-list above.
    gen_match = re.search(r"gen\s*=\s*\((.*?)\);", coverage_floor_script, re.DOTALL)
    if not gen_match:
        failures.append("flutter-ci.yml: generated-source exclusion list is unreadable")
    else:
        patterns = re.findall(
            r"\$0\s*~\s*/((?:\\.|[^/])*)/",
            gen_match.group(1),
        )
        subjects: set[str] = set()
        flutter_lib = root / "apps/flutter/lib"
        for source in flutter_lib.rglob("*.dart"):
            relative = source.relative_to(flutter_lib).as_posix()
            subjects.add(f"SF:lib/{relative}")
            for part in re.findall(
                r"\bpart\s+['\"]([^'\"]+\.g\.dart)['\"]\s*;",
                source.read_text(),
            ):
                parent = source.parent.relative_to(flutter_lib).as_posix()
                prefix = "" if parent == "." else f"{parent}/"
                subjects.add(f"SF:lib/{prefix}{part}")
        for pattern in patterns:
            python_pattern = pattern.replace(r"[\/\\]", "/").replace(r"\/", "/")
            try:
                resolves = any(re.search(python_pattern, subject) for subject in subjects)
            except re.error as error:
                failures.append(
                    f"flutter-ci.yml: invalid generated exclusion /{pattern}/: {error}"
                )
                continue
            if not resolves:
                failures.append(
                    f"flutter-ci.yml: generated exclusion /{pattern}/ resolves to no output"
                )

    unreach_match = re.search(
        r"unreach\s*=\s*\(\$0\s*~\s*/\[\\/\\\\\]\(([^)]+)\)",
        coverage_floor_script,
    )
    if not unreach_match:
        failures.append("flutter-ci.yml: unreachable-source exclusion list is unreadable")
    else:
        for name in unreach_match.group(1).split("|"):
            matches = list((root / "apps/flutter/lib").rglob(f"{name}.dart"))
            if not matches:
                failures.append(
                    f"flutter-ci.yml: unreachable exclusion {name}.dart resolves to no source"
                )

release_bundle_name = "Build App Bundle (the format Play actually requires)"
require_failing_flutter_step(
    "flutter-ci.yml",
    flutter_ci,
    release_bundle_name,
    "flutter build appbundle --release",
)
release_bundle = indented_block(
    flutter_ci, f"      - name: {release_bundle_name}", 6
)
release_bundle_script = run_script(release_bundle)
compile_signing_opt_ins = re.findall(
    r"^\s+BRIGHTPATH_ALLOW_NON_PUBLISHABLE_RELEASE:\s*['\"]?true['\"]?\s*$",
    flutter_ci,
    flags=re.MULTILINE,
)
if len(compile_signing_opt_ins) != 1:
    failures.append(
        "flutter-ci.yml: non-publishable release opt-in must appear exactly once"
    )
if not re.search(
    r"^\s+BRIGHTPATH_ALLOW_NON_PUBLISHABLE_RELEASE:\s*['\"]?true['\"]?\s*$",
    release_bundle,
    flags=re.MULTILINE,
):
    failures.append(
        "flutter-ci.yml: release AAB compile check must explicitly opt into "
        "non-publishable signing"
    )
if "--no-pub" in release_bundle_script:
    failures.append(
        "flutter-ci.yml: release AAB must regenerate production plugin wiring; "
        "--no-pub can reuse the dev-only integration_test registrant"
    )
elif release_bundle_script:
    with tempfile.TemporaryDirectory(
        prefix="brightpath-release-plugin-refresh-"
    ) as temp:
        fake_bin = Path(temp) / "bin"
        fake_bin.mkdir()
        marker = Path(temp) / "production-plugin-wiring-refreshed"
        executable(
            fake_bin / "flutter",
            "#!/bin/sh\n"
            "if [ \"$*\" != 'build appbundle --release' ]; then exit 67; fi\n"
            ': > "$PLUGIN_REFRESH_MARKER"\n',
        )
        result = subprocess.run(
            ["/bin/bash", "-c", release_bundle_script],
            cwd=root / "apps/flutter",
            env=os.environ
            | {
                "PATH": f"{fake_bin}:{os.environ['PATH']}",
                "PLUGIN_REFRESH_MARKER": str(marker),
                "BRIGHTPATH_ALLOW_NON_PUBLISHABLE_RELEASE": "true",
            },
            capture_output=True,
            text=True,
        )
        if result.returncode != 0 or not marker.is_file():
            failures.append(
                "flutter-ci.yml: release AAB step does not refresh production plugin wiring"
            )

flutter_app_lock = root / "apps/flutter/pubspec.lock"
if not flutter_app_lock.is_file() or flutter_app_lock.stat().st_size == 0:
    failures.append("Flutter app: committed pubspec.lock is missing")
elif subprocess.run(
    ["git", "ls-files", "--error-unmatch", "apps/flutter/pubspec.lock"],
    cwd=root,
    capture_output=True,
).returncode != 0:
    failures.append("Flutter app: pubspec.lock is not tracked")

if failures:
    for failure in failures:
        print(f"FAIL: {failure}")
    raise SystemExit(1)

print("PASS: Flutter workflow failure and trigger guards")
PY

FIXTURE=$(mktemp -d)
trap 'rm -r -- "$FIXTURE"' EXIT
mkdir -p \
  "$FIXTURE/apps/flutter/android/app" \
  "$FIXTURE/fake-bin"

cat > "$FIXTURE/fake-bin/keytool" <<'FAKE_KEYTOOL'
#!/usr/bin/env bash
set -euo pipefail
keystore=""
while [ "$#" -gt 0 ]; do
  if [ "$1" = "-keystore" ]; then
    shift
    keystore=${1:-}
  fi
  shift
done
test -n "$keystore"
: > "$keystore"
FAKE_KEYTOOL
chmod +x "$FIXTURE/fake-bin/keytool"

if ! (
  cd "$FIXTURE"
  PATH="$FIXTURE/fake-bin:$PATH" \
    bash "$REPO_ROOT/scripts/generate-android-keystore.sh" \
    <<< $'secret-password\nsecret-password'
) >/dev/null; then
  echo "FAIL: generate-android-keystore.sh did not complete in the isolated fixture"
  STATUS=1
fi

if [ ! -f "$FIXTURE/apps/flutter/android/app/brightpath-release.jks" ]; then
  echo "FAIL: generated keystore is not in android/app/, where Gradle resolves it"
  STATUS=1
fi

KEY_PROPERTIES="$FIXTURE/apps/flutter/android/key.properties"
if [ ! -f "$KEY_PROPERTIES" ]; then
  echo "FAIL: key.properties was not generated at android/key.properties"
  STATUS=1
elif ! grep -qx 'storeFile=brightpath-release.jks' "$KEY_PROPERTIES"; then
  echo "FAIL: key.properties does not name the module-relative keystore"
  STATUS=1
fi

if [ -f "$FIXTURE/apps/flutter/android/brightpath-release.jks" ]; then
  echo "FAIL: generator left the keystore in android/, outside the :app module"
  STATUS=1
fi

# INV-VERIFY-082: the native release gate fails closed. Every case below runs the
# real scripts against fixtures in temporary directories, never the live repo.
python3 - "$REPO_ROOT" <<'PY' || STATUS=1
import datetime
import json
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import Optional

root = Path(sys.argv[1])
failures: list[str] = []
REF = "scripts/check-native-release-ref.sh"
APPROVAL = "scripts/check-native-release-approval.sh"
PROFILE = "native-android-production"
WORKFLOW = ".github/workflows/flutter-release.yml"
SPEC = "docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md"
CLEAN_ENV = {
    key: value
    for key, value in os.environ.items()
    if key not in ("GITHUB_REF", "GITHUB_SHA", "NATIVE_RELEASE_PROFILE")
}


def run_script(script: str, args: list[str], cwd: Path, extra_env: dict[str, str]):
    env = dict(CLEAN_ENV)
    env.update(extra_env)
    return subprocess.run(
        ["bash", str(root / script), *args],
        cwd=cwd,
        env=env,
        capture_output=True,
        text=True,
    )


def block(text: str, header: str, indent: int) -> str:
    lines = text.splitlines()
    if header not in lines:
        return ""
    start = lines.index(header)
    out = [lines[start]]
    for line in lines[start + 1 :]:
        if line.strip() and len(line) - len(line.lstrip()) <= indent:
            break
        out.append(line)
    return "\n".join(out)


# 1. Workflow: an unconditional guard job runs first and every other job needs it.
workflow_path = root / WORKFLOW
workflow = workflow_path.read_text() if workflow_path.is_file() else ""
guard = block(workflow, "  release-guard:", 2)
if not guard:
    failures.append(f"{WORKFLOW}: no release-guard job gates the publishing jobs")
else:
    ref_run = guard.find(f"bash {REF}")
    approval_run = guard.find(f"bash {APPROVAL}")
    if ref_run < 0:
        failures.append(f"{WORKFLOW}: release-guard does not run {REF}")
    if approval_run < 0:
        failures.append(f"{WORKFLOW}: release-guard does not run {APPROVAL}")
    if 0 <= ref_run and 0 <= approval_run and ref_run > approval_run:
        failures.append(f"{WORKFLOW}: release-guard runs the approval check before the ref check")
    if "fetch-depth: 0" not in guard:
        failures.append(f"{WORKFLOW}: release-guard checkout must be full-history (fetch-depth: 0)")
    if f"NATIVE_RELEASE_PROFILE: {PROFILE}" not in guard:
        failures.append(f"{WORKFLOW}: release-guard does not set NATIVE_RELEASE_PROFILE={PROFILE}")
    if re.search(r"^\s+(if|continue-on-error):", guard, re.M):
        failures.append(f"{WORKFLOW}: release-guard steps must be unconditional")

job_names = re.findall(r"^  ([A-Za-z0-9_-]+):\s*$", workflow.split("\njobs:\n", 1)[-1], re.M)
for job in job_names:
    if job == "release-guard":
        continue
    body = block(workflow, f"  {job}:", 2)
    if not re.search(r"^    needs:\s*release-guard\s*$", body, re.M):
        failures.append(f"{WORKFLOW}: job {job} does not declare needs: release-guard")

# 2. Approval check: exact, strict record; anything else exits non-zero.
TODAY = datetime.datetime.now(datetime.timezone.utc).date()
TOMORROW = TODAY + datetime.timedelta(days=1)


def record(drop: Optional[str] = None, **overrides) -> str:
    data = {
        "status": "approved",
        "session_custody_adr": "ADR-012",
        "session_custody_adr_status": "accepted",
        "approved_by": "Release Owner",
        "approval_date": TODAY.isoformat(),
        "release_profile": PROFILE,
    }
    data.update(overrides)
    if drop:
        data.pop(drop)
    return json.dumps(data)


VALID = record()
# SYNTHETIC positive custody evidence, never an owner approval or a live ADR edit.
ADR_PATH = "docs/architecture/ADR/ADR-012-NATIVE-SESSION-CUSTODY.md"
ADR_VALID = (
    "# ADR-012: SYNTHETIC gate fixture, not release evidence\n\n"
    "- **Status:** Accepted\n"
    "- **Custody-Evidence:** INV-SEC-022\n"
)
APPROVAL_CASES = [
    ("synthetic valid approved record", ("text", VALID), PROFILE, True),
    ("missing file", ("missing", None), PROFILE, False),
    ("empty file", ("text", ""), PROFILE, False),
    ("partial record", ("text", '{"status": "approved"}'), PROFILE, False),
    ("pending status", ("text", record(status="pending")), PROFILE, False),
    ("status case mismatch", ("text", record(status="Approved")), PROFILE, False),
    ("ADR status proposed", ("text", record(session_custody_adr_status="proposed")), PROFILE, False),
    ("ADR status missing", ("text", record(drop="session_custody_adr_status")), PROFILE, False),
    ("malformed ADR id", ("text", record(session_custody_adr="ADR-12")), PROFILE, False),
    ("approver blank", ("text", record(approved_by="   ")), PROFILE, False),
    ("approver control char", ("text", record(approved_by="Owner\u0007")), PROFILE, False),
    ("profile mismatch", ("text", record(release_profile="native-ios-production")), PROFILE, False),
    ("profile env unset", ("text", VALID), "", False),
    ("date before 2026", ("text", record(approval_date="2025-12-31")), PROFILE, False),
    ("date in the future", ("text", record(approval_date=TOMORROW.isoformat())), PROFILE, False),
    ("impossible date", ("text", record(approval_date="2026-02-30")), PROFILE, False),
    ("date missing", ("text", record(drop="approval_date")), PROFILE, False),
    ("duplicate key", ("text", '{"status": "pending", ' + VALID[1:]), PROFILE, False),
    ("NaN constant", ("text", VALID.replace('"approved_by"', '"x": NaN, "approved_by"', 1)), PROFILE, False),
    ("UTF-8 BOM", ("text", "\ufeff" + VALID), PROFILE, False),
    ("non-UTF-8 bytes", ("bytes", b"\xff" + VALID.encode()), PROFILE, False),
    ("array root", ("text", "[]"), PROFILE, False),
    ("symlinked file", ("symlink", None), PROFILE, False),
    ("directory in place of file", ("directory", None), PROFILE, False),
]

for label, (kind, payload), profile, should_pass in APPROVAL_CASES:
    with tempfile.TemporaryDirectory(prefix="nr-approval-") as tmp_name:
        tmp = Path(tmp_name)
        target = tmp / "docs/architecture/native-release-profile-approval.json"
        target.parent.mkdir(parents=True)
        adr_target = tmp / ADR_PATH
        adr_target.parent.mkdir()
        adr_target.write_text(ADR_VALID, encoding="utf-8")
        if kind == "text":
            target.write_text(payload, encoding="utf-8")
        elif kind == "bytes":
            target.write_bytes(payload)
        elif kind == "symlink":
            outside = tmp / "elsewhere.json"
            outside.write_text(VALID, encoding="utf-8")
            target.symlink_to(outside)
        elif kind == "directory":
            target.mkdir()
        result = run_script(APPROVAL, [str(tmp)], tmp, {"NATIVE_RELEASE_PROFILE": profile})
        passed = result.returncode == 0
        if passed != should_pass:
            failures.append(
                f"{APPROVAL}: case '{label}' exit {result.returncode}, expected "
                f"{'0' if should_pass else 'non-zero'}"
            )
        if should_pass and "Native release profile approval present." not in result.stdout:
            failures.append(f"{APPROVAL}: valid record did not print the approval line")

# O9: the record's claimed status is not evidence. Resolve the cited ADR id,
# requiring Accepted status and the custody marker in the SAME regular file.
ADR_CASES = [
    ("synthetic Accepted custody ADR", "text", ADR_VALID, VALID, True, ""),
    ("synthetic annotated Accepted status", "text",
     ADR_VALID.replace("Accepted\n", "Accepted — synthetic owner fixture\n"), VALID, True, ""),
    ("synthetic Status heading", "text",
     ADR_VALID.replace("- **Status:** Accepted", "## Status\n\nAccepted"), VALID, True, ""),
    ("synthetic plain marker", "text",
     ADR_VALID.replace("- **Custody-Evidence:**", "Custody-Evidence:"), VALID, True, ""),
    ("synthetic accepted ADR plus unsigned amendment", "amendment", ADR_VALID, VALID, True, ""),
    ("missing ADR directory", "missing-dir", None, VALID, False, "custody ADR evidence is unreadable"),
    ("missing ADR file", "missing", None, VALID, False, "no ADR file matches ADR-012"),
    ("Proposed ADR file", "text", ADR_VALID.replace("Accepted", "Proposed"), VALID, False,
     "must have Accepted status and the Custody-Evidence: INV-SEC-022 marker"),
    ("markerless ADR file", "text", ADR_VALID.replace("- **Custody-Evidence:** INV-SEC-022\n", ""),
     VALID, False, "must have Accepted status and the Custody-Evidence: INV-SEC-022 marker"),
    ("wrong ADR id in record", "text", ADR_VALID, record(session_custody_adr="ADR-999"), False,
     "no ADR file matches ADR-999"),
    ("wrong ADR id in filename", "wrong-id", ADR_VALID, VALID, False, "no ADR file matches ADR-012"),
    ("ADR id prefix collision", "prefix", ADR_VALID, VALID, False, "no ADR file matches ADR-012"),
    ("empty ADR file", "text", "", VALID, False, "must have Accepted status"),
    ("missing ADR status", "text", ADR_VALID.replace("- **Status:** Accepted\n", ""),
     VALID, False, "must have Accepted status"),
    ("lowercase ADR status", "text", ADR_VALID.replace("Accepted", "accepted"),
     VALID, False, "must have Accepted status"),
    ("Accepted prefix is not status", "text", ADR_VALID.replace("Accepted", "Acceptedly"),
     VALID, False, "must have Accepted status"),
    ("first ADR status wins", "text", "Status: Proposed\n" + ADR_VALID,
     VALID, False, "must have Accepted status"),
    ("wrong custody marker", "text", ADR_VALID.replace("INV-SEC-022", "INV-SEC-021"),
     VALID, False, "must have Accepted status"),
    ("custody marker mentioned only in prose", "text",
     ADR_VALID.replace("- **Custody-Evidence:** INV-SEC-022", "Mentions Custody-Evidence: INV-SEC-022 in prose."),
     VALID, False, "must have Accepted status"),
    ("split status and custody marker", "split", ADR_VALID, VALID, False, "must have Accepted status"),
    ("non-UTF-8 ADR file", "bytes", b"\xff", VALID, False, "custody ADR evidence is unreadable"),
    ("symlinked ADR file", "symlink", ADR_VALID, VALID, False, "must be a regular file, not a symlink"),
    ("directory in place of ADR file", "directory", None, VALID, False, "must be a regular file"),
    ("symlinked ADR directory", "symlink-dir", ADR_VALID, VALID, False,
     "ADR directory must not be symlinked"),
    ("symlinked approval directory", "symlink-architecture", ADR_VALID, VALID, False,
     "approval directory docs/architecture must not resolve outside the repository"),
]
for label, kind, payload, approval, should_pass, error in ADR_CASES:
    with tempfile.TemporaryDirectory(prefix="nr-custody-adr-") as tmp_name:
        tmp = Path(tmp_name)
        architecture = tmp / "docs/architecture"
        architecture.mkdir(parents=True)
        if kind == "symlink-architecture":
            architecture.rmdir()
            outside = tmp / "elsewhere-architecture"
            outside.mkdir()
            architecture.symlink_to(outside, target_is_directory=True)
        (architecture / "native-release-profile-approval.json").write_text(approval, encoding="utf-8")
        adr_dir = architecture / "ADR"
        if kind != "missing-dir":
            adr_dir.mkdir()
        adr_target = tmp / ADR_PATH
        if kind in ("text", "amendment", "symlink-architecture"):
            adr_target.write_text(payload, encoding="utf-8")
        elif kind in ("wrong-id", "prefix"):
            name = "ADR-999-CUSTODY.md" if kind == "wrong-id" else "ADR-0120-CUSTODY.md"
            (adr_dir / name).write_text(payload, encoding="utf-8")
        elif kind == "bytes":
            adr_target.write_bytes(payload)
        elif kind == "directory":
            adr_target.mkdir()
        elif kind == "symlink":
            outside = tmp / "elsewhere.md"
            outside.write_text(payload, encoding="utf-8")
            adr_target.symlink_to(outside)
        elif kind == "symlink-dir":
            adr_dir.rmdir()
            outside = tmp / "elsewhere-adr"
            outside.mkdir()
            adr_dir.symlink_to(outside, target_is_directory=True)
            adr_target.write_text(payload, encoding="utf-8")
        elif kind == "split":
            adr_target.write_text(ADR_VALID.replace("- **Custody-Evidence:** INV-SEC-022\n", ""))
            (adr_dir / "ADR-012-AMENDMENT.md").write_text(ADR_VALID.replace("Accepted", "Proposed"))
        if kind == "amendment":
            (adr_dir / "ADR-012-AMENDMENT.md").write_text("# SYNTHETIC unsigned amendment\n")
        result = run_script(APPROVAL, [str(tmp)], tmp, {"NATIVE_RELEASE_PROFILE": PROFILE})
        output = result.stdout + result.stderr
        if (result.returncode == 0) != should_pass:
            failures.append(
                f"{APPROVAL}: case '{label}' exit {result.returncode}, expected "
                f"{'0' if should_pass else 'non-zero'}"
            )
        elif should_pass and "Native release profile approval present." not in result.stdout:
            failures.append(f"{APPROVAL}: case '{label}' did not print the approval line")
        elif not should_pass and error not in output:
            failures.append(f"{APPROVAL}: case '{label}' rejected for the wrong reason: {output.strip()}")
        else:
            print(f"ok: custody ADR {'accept SYNTHETIC' if should_pass else 'reject'}: {label} (exit {result.returncode})")

# 3 and 4. Ref check: only main or a strict vX.Y.Z tag on main history may publish.
with tempfile.TemporaryDirectory(prefix="nr-ref-") as tmp_name:
    repo = Path(tmp_name)
    identity = ["-c", "user.name=gate", "-c", "user.email=gate@example.invalid",
                "-c", "commit.gpgsign=false"]

    def git(*args: str) -> str:
        return subprocess.run(["git", *identity, *args], cwd=repo, capture_output=True,
                              text=True, check=True).stdout.strip()

    git("init", "-q")
    git("symbolic-ref", "HEAD", "refs/heads/main")
    git("commit", "-q", "--allow-empty", "-m", "main")
    main_sha = git("rev-parse", "HEAD")
    git("update-ref", "refs/remotes/origin/main", main_sha)
    git("symbolic-ref", "HEAD", "refs/heads/feature/x")
    git("commit", "-q", "--allow-empty", "-m", "feature")
    feature_sha = git("rev-parse", "HEAD")

    REF_CASES = [
        ("refs/heads/main", main_sha, True),
        ("refs/tags/v1.0.0", main_sha, True),
        ("refs/heads/feature/x", feature_sha, False),
        ("refs/heads/feature/x", main_sha, False),
        ("refs/tags/v1.0.1", feature_sha, False),
        ("refs/tags/v01.0.0", main_sha, False),
        ("refs/tags/v1.0", main_sha, False),
        ("refs/tags/vfoo", main_sha, False),
        ("refs/tags/v1.0.0-rc1", main_sha, False),
        ("refs/tags/v1.0.0", "main", False),
        ("refs/tags/v1.0.0", "", False),
        ("refs/remotes/origin/main", main_sha, False),
        ("", main_sha, False),
    ]
    for ref, sha, should_pass in REF_CASES:
        result = run_script(REF, [], repo, {"GITHUB_REF": ref, "GITHUB_SHA": sha})
        if (result.returncode == 0) != should_pass:
            failures.append(
                f"{REF}: GITHUB_REF={ref!r} sha={sha[:12]!r} exit {result.returncode}, "
                f"expected {'0' if should_pass else 'non-zero'}"
            )

# 5. Spec: INV-VERIFY-082 exists and names both gate scripts and the guard test.
spec_path = root / SPEC
spec = spec_path.read_text() if spec_path.is_file() else ""
clause_match = re.search(r"^### INV-VERIFY-082 — .*?(?=^### |\Z)", spec, re.M | re.S)
if not clause_match:
    failures.append(f"{SPEC}: INV-VERIFY-082 clause is missing")
else:
    clause = clause_match.group()
    for needle in (REF, APPROVAL, "scripts/test-flutter-workflow-guards.sh"):
        if needle not in clause:
            failures.append(f"{SPEC}: INV-VERIFY-082 does not cite {needle}")

for failure in failures:
    print(f"FAIL: native-release gate: {failure}")
print(f"native-release cases: {len(APPROVAL_CASES)} approval records, {len(ADR_CASES)} custody ADRs, {len(REF_CASES)} refs, {len(failures)} failures")
raise SystemExit(1 if failures else 0)
PY

if [ "$STATUS" -eq 0 ]; then
  echo "PASS: Android keystore generator matches the Gradle signing contract"
fi

exit "$STATUS"
