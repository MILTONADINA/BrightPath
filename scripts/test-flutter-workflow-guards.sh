#!/usr/bin/env bash
# Regression guards for Flutter release/build workflow wiring.
set -uo pipefail

SCRIPT_DIR=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
REPO_ROOT=${1:-"$(cd -- "$SCRIPT_DIR/.." && pwd)"}
STATUS=0

python3 - "$REPO_ROOT" <<'PY' || STATUS=1
from pathlib import Path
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
    try:
        start = lines.index("        run: |")
    except ValueError:
        return ""
    body: list[str] = []
    for line in lines[start + 1 :]:
        if line.strip() and not line.startswith("          "):
            break
        body.append(line[10:] if line else "")
    return "\n".join(body)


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
    if re.search(r"(^|\s)\|\|(\s|$)", ios_run_script):
        failures.append(
            "ios-build.yml: unsigned release build must not mask flutter's exit status"
        )
    if ios_run_script:
        with tempfile.TemporaryDirectory(prefix="brightpath-ios-guard-") as temp:
            fake_bin = Path(temp) / "bin"
            fake_bin.mkdir()
            fake_flutter = fake_bin / "flutter"
            fake_flutter.write_text("#!/bin/sh\nexit 29\n")
            fake_flutter.chmod(0o755)
            result = subprocess.run(
                ["bash", "-c", ios_run_script],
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

ios_upload = indented_block(
    ios, "      - name: Upload iOS build artifact", 6
)
if "if-no-files-found: error" not in ios_upload:
    failures.append(
        "ios-build.yml: missing iOS output must fail artifact upload"
    )

flutter_ci = read(".github/workflows/flutter-ci.yml")
for event in ("push", "pull_request"):
    trigger = indented_block(flutter_ci, f"  {event}:", 2)
    if ".github/workflows/flutter-ci.yml" not in trigger:
        failures.append(
            f"flutter-ci.yml: {event} paths must include the workflow itself"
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
