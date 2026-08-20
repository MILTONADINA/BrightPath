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
    "flutter analyze --no-fatal-infos",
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
    "flutter analyze --no-fatal-infos",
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
