#!/usr/bin/env bash
# INV-SEC-087: OS dependencies belong in the image, never in a non-root CI step.
set -euo pipefail

if [[ $# -ne 1 || -z "$1" ]]; then
  echo 'Usage: install-playwright-chromium.sh <pnpm-filter>' >&2
  exit 2
fi

if [[ "$(id -u)" == 0 ]] || sudo -n true 2>/dev/null; then
  pnpm --filter "$1" exec playwright install --with-deps chromium
  exit 0
fi

pnpm --filter "$1" exec playwright install chromium
# Match the installed revision, not an older shell left in a persistent cache.
shell_root=$(pnpm --filter "$1" exec node -e '
  const browser = require("@playwright/test").chromium.executablePath();
  const match = browser.match(/^(.*)\/chromium-(\d+)\//);
  if (!match) throw new Error("Cannot locate the Linux Chromium headless shell");
  process.stdout.write(match[1] + "/chromium_headless_shell-" + match[2]);
')
shell_binary=$(find "$shell_root" -type f -name chrome-headless-shell -print)
# Corpus floor: exactly one headless shell must be found; zero means the install wrote
# nothing here, more than one means a stale revision shares the folder.
MIN_SHELL_BINARIES=1
shell_binaries_found=$(printf '%s\n' "$shell_binary" | awk 'NF { n++ } END { print n + 0 }')
if [[ "$shell_binaries_found" -ne "$MIN_SHELL_BINARIES" || ! -f "$shell_binary" ]]; then
  echo "ERROR: installed Chromium headless shell not found uniquely under $shell_root" >&2
  exit 1
fi
if ! dependencies=$(ldd "$shell_binary" 2>&1); then
  printf 'ERROR: cannot validate Chromium dependencies: %s\n' "$dependencies" >&2
  exit 1
fi
if [[ "$dependencies" == *'not found'* ]]; then
  printf 'ERROR: runner image lacks Chromium OS dependencies; rebuild the runner image.\n%s\n' "$dependencies" >&2
  exit 1
fi
echo 'PASS: installed Chromium headless shell has no missing shared libraries'
