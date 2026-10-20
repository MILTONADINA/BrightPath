#!/usr/bin/env bash
# Regression guards for Flutter release/build workflow wiring.
set -uo pipefail

SCRIPT_DIR=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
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

# INV-VERIFY-063: publishing is fail-closed on an approved native release
# profile, a missing SENTRY_DSN fails, and builds are obfuscated with symbols
# uploaded. The approval script is executed against fixtures, not grepped.
guard_job = indented_block(release, "  release-guard:", 2)
if not guard_job:
    failures.append("flutter-release.yml: release-guard job is missing")
else:
    if "continue-on-error:" in guard_job or re.search(r"^\s+if:", guard_job, re.MULTILINE):
        failures.append(
            "flutter-release.yml: release-guard must be unconditional and fail closed"
        )
    guard_script = run_script(
        indented_block(guard_job, "      - name: Require approved native release profile", 6)
    )
    if guard_script.strip() != "bash scripts/check-native-release-approval.sh":
        failures.append(
            "flutter-release.yml: release-guard must run scripts/check-native-release-approval.sh exactly"
        )
jobs_section = release.split("\njobs:\n", 1)[-1]
job_names = re.findall(r"^  ([A-Za-z0-9_-]+):\s*$", jobs_section, re.MULTILINE)
if "release-guard" not in job_names:
    failures.append("flutter-release.yml: release-guard job is missing")
for job_name in job_names:
    if job_name == "release-guard":
        continue
    job_text = indented_block(release, f"  {job_name}:", 2)
    needs_line = re.search(r"^    needs:\s*(.*)$", job_text, re.MULTILINE)
    needed = re.findall(r"[A-Za-z0-9_-]+", needs_line.group(1)) if needs_line else []
    if "release-guard" not in needed:
        failures.append(
            f"flutter-release.yml: job {job_name} must need release-guard so nothing is signed or uploaded unapproved"
        )

approval_script = root / "scripts/check-native-release-approval.sh"
approved = {
    "status": "approved",
    "session_custody_adr": "ADR-X",
    "session_custody_adr_status": "accepted",
    "approved_by": "owner",
    "approval_date": "2026-10-19",
    "release_profile": "profile-1",
}
cases = [
    ("missing file", None, False),
    ("invalid json", "{", False),
    ("not an object", "[]", False),
    ("pending status", json.dumps(approved | {"status": "pending"}), False),
    ("blank adr", json.dumps(approved | {"session_custody_adr": " "}), False),
    ("no approver", json.dumps({k: v for k, v in approved.items() if k != "approved_by"}), False),
    ("empty file", "", False),
    ("empty object", "{}", False),
    ("legacy four-field approval", json.dumps({k: v for k, v in approved.items() if k not in ("session_custody_adr_status", "approval_date")}), False),
    ("no adr", json.dumps({k: v for k, v in approved.items() if k != "session_custody_adr"}), False),
    ("adr proposed", json.dumps(approved | {"session_custody_adr_status": "proposed"}), False),
    ("adr status missing", json.dumps({k: v for k, v in approved.items() if k != "session_custody_adr_status"}), False),
    ("no date", json.dumps({k: v for k, v in approved.items() if k != "approval_date"}), False),
    ("blank date", json.dumps(approved | {"approval_date": ""}), False),
    ("non-date text", json.dumps(approved | {"approval_date": "yesterday"}), False),
    ("impossible date", json.dumps(approved | {"approval_date": "2026-02-30"}), False),
    ("compact date", json.dumps(approved | {"approval_date": "20261019"}), False),
    ("numeric date", json.dumps(approved | {"approval_date": 20261019}), False),
    ("no release profile", json.dumps({k: v for k, v in approved.items() if k != "release_profile"}), False),
    ("blank release profile", json.dumps(approved | {"release_profile": "  "}), False),
    ("non-string release profile", json.dumps(approved | {"release_profile": 7}), False),
    ("approved", json.dumps(approved), True),
]
for label, content, should_pass in cases:
    with tempfile.TemporaryDirectory(prefix="brightpath-release-approval-") as temp:
        docs = Path(temp) / "docs/architecture"
        docs.mkdir(parents=True)
        if content is not None:
            (docs / "native-release-profile-approval.json").write_text(content)
        result = subprocess.run(
            ["/bin/bash", str(approval_script), temp],
            capture_output=True,
            text=True,
        )
        if (result.returncode == 0) != should_pass:
            failures.append(
                f"check-native-release-approval.sh: case '{label}' returned {result.returncode}"
            )
if (root / "docs/architecture/native-release-profile-approval.json").exists():
    approved_now = subprocess.run(
        ["/bin/bash", str(approval_script), str(root)], capture_output=True
    ).returncode == 0
    if not approved_now:
        failures.append("native-release-profile-approval.json exists but is not a valid approval")

preflight = indented_block(release, "      - name: Preflight — required release secrets must exist", 6)
preflight_script = run_script(preflight)
with tempfile.TemporaryDirectory(prefix="brightpath-release-preflight-") as temp:
    for missing_dsn, should_pass in (("", False), ("https://dsn.invalid/1", True)):
        result = subprocess.run(
            ["/bin/bash", "-c", preflight_script],
            env=os.environ | {
                "API_BASE_URL": "https://x.invalid",
                "SUPABASE_URL": "https://x.invalid",
                "SUPABASE_ANON_KEY": "k",
                "SENTRY_DSN": missing_dsn,
            },
            cwd=temp,
            capture_output=True,
            text=True,
        )
        if not preflight_script or (result.returncode == 0) != should_pass:
            failures.append(
                f"flutter-release.yml: preflight with SENTRY_DSN={missing_dsn!r} returned {result.returncode}"
            )

for build_name in ("Build AAB (Play Store)", "Build APK (sideloading)"):
    build_script = run_script(indented_block(release, f"      - name: {build_name}", 6))
    for flag in ("--obfuscate", "--split-debug-info="):
        if flag not in build_script:
            failures.append(f"flutter-release.yml: {build_name} must pass {flag}")
symbols = indented_block(release, "      - name: Upload debug symbols artifact", 6)
if "path: apps/flutter/build/debug-info" not in symbols or "if-no-files-found: error" not in symbols:
    failures.append(
        "flutter-release.yml: split debug symbols must be uploaded and a missing directory must fail"
    )

if failures:
    for failure in failures:
        print(f"FAIL: {failure}")
    raise SystemExit(1)

print("PASS: Flutter workflow failure and trigger guards")
PY

FIXTURE=$(mktemp -d)
trap 'rm -rf "$FIXTURE"' EXIT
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

if [ "$STATUS" -eq 0 ]; then
  echo "PASS: Android keystore generator matches the Gradle signing contract"
fi

exit "$STATUS"
