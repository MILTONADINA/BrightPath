#!/usr/bin/env bash
# Up-front preconditions for scripts/ci-local-gates.sh.
#
# A full gate run takes hours, and before this block it discovered a missing
# tool where that tool was first used: the canonical backend receipt at gate
# [28], dart at [27], flutter at [40], docker at [17]/[60]/[71], trivy at [81],
# all after the portal test shards of gate [21]. A run that was certain to fail
# therefore failed late. This script checks, in seconds and before gate [1],
# every external precondition a later gate needs, and prints ONE list of
# everything that is missing.
#
# Contract (what keeps this from weakening or strengthening any gate):
#   * REQUIRED items are only those whose absence makes a named later gate FAIL
#     anyway. Stopping early on one changes when the run fails, never whether.
#   * WARN items are conditions under which a later gate passes or skips
#     without doing its full work (see the PR that added this file for the
#     line-numbered list). They are printed, never fatal, and no gate is
#     changed here.
#   * It reads; it writes nothing in the repository and starts no container.
#
# Usage (from the repository root, as ci-local-gates.sh runs it):
#   bash scripts/ci-local-gates-preflight.sh             check this machine
#   bash scripts/ci-local-gates-preflight.sh --selftest  prove each detector fires
set -uo pipefail

MISSING=()
WARNINGS=()
need() { MISSING+=("$1"); }   # need "<what> — <why / which gates>"
warn() { WARNINGS+=("$1"); }
has() { command -v "$1" >/dev/null 2>&1; }

# Run a probe with a ceiling so a hung daemon cannot stall the preflight.
bounded() {
  if has timeout; then timeout "$@"; else shift; "$@"; fi
}

# The exact pins the gates compare. Each is read from the file the gate itself
# reads, so a bumped pin cannot leave this check behind.
pin_deno() { tr -d '[:space:]' < .deno-version 2>/dev/null; }
pin_dart() {
  awk -F'"' '/^DART_VERSION="/ { print $2; exit }' scripts/mobile-dart-sdk.sh 2>/dev/null
}
pin_trivy() {
  awk -F"'" '/^export const TRIVY_VERSION = / { print $2; exit }' \
    scripts/check-container-iac-scan.mjs 2>/dev/null
}
pin_flutter() {
  awk -F'"' '/"flutter"[[:space:]]*:/ { print $4; exit }' apps/flutter/.fvmrc 2>/dev/null
}
pin_pnpm() {
  awk -F'"' '/"packageManager"[[:space:]]*:/ { sub(/^pnpm@/, "", $4); print $4; exit }' \
    package.json 2>/dev/null
}

check_tools() {
  local t
  # Binaries whose absence fails the named gates (exit 127 or an explicit FAIL).
  for t in \
    "git|graph proof, [6], [13], [14a], [48], [60], [69], [94], [98]" \
    "python3|[2], [4], [5], [7], [12], [30], [41], [48], [66]" \
    "node|every gate after [4]" \
    "npm|[6] backend build, [15a] backend lint" \
    "npx|[27] OpenAPI Generator, [79] SBOM" \
    "pnpm|[9], [15b], [21], [23], [32], [70], [76], [77]" \
    "java|[27] OpenAPI Generator 7.20.0" \
    "ruby|[30], [65], [71] (YAML AST parsing)" \
    "perl|[21] portal and marketing pass counts" \
    "semgrep|[30] rule mutation tests, [77] unzipper reachability" \
    "shellcheck|[71] self-host regression" \
    "shasum|[71] self-host regression" \
    "diff|[27], [31]" \
    "getconf|[27]" \
    "tar|[71], [79]"; do
    has "${t%%|*}" || need "${t%%|*} not on PATH — ${t#*|}"
  done
  has lua || has luajit || need "lua or luajit not on PATH — [71] envoy query-apikey test"
  # Gate [71] runs monitoring/deploy.sh with PATH reduced to the system dirs.
  PATH=/usr/bin:/bin:/usr/sbin:/sbin command -v openssl >/dev/null 2>&1 \
    || need "openssl not in /usr/bin, /bin, /usr/sbin or /sbin — [71] uses a restricted PATH"

  # Exact version pins the gates compare.
  local want have
  want=$(pin_deno)
  if ! has deno; then
    need "deno ${want:-?} not on PATH — [12] edge suite and M-Pesa proofs"
  else
    have=$(deno --version 2>/dev/null | awk 'NR == 1 && $1 == "deno" { print $2 }')
    [ -n "$want" ] && [ "$have" = "$want" ] \
      || need "deno ${have:-unknown} found, .deno-version pins ${want:-?} — [12] compares exactly"
  fi
  want=$(pin_dart)
  if ! has dart; then
    need "dart ${want:-?} not on PATH — [27] generated SDKs, [40] build_runner"
  else
    have=$(dart --version 2>&1 | awk '{ for (i = 1; i < NF; i++) if ($i == "version:") { print $(i + 1); exit } }')
    [ -n "$want" ] && [ "$have" = "$want" ] \
      || need "dart ${have:-unknown} found, scripts/mobile-dart-sdk.sh pins ${want:-?} — [27] compares exactly"
  fi
  want=$(pin_flutter)
  if ! has flutter; then
    need "flutter ${want:-?} not on PATH — [40] analyze and test"
  else
    have=$(bounded 60 flutter --version 2>/dev/null | awk 'NR == 1 && $1 == "Flutter" { print $2 }')
    [ "$have" = "$want" ] \
      || warn "flutter ${have:-unknown} found, apps/flutter/.fvmrc pins ${want:-?}; gate [40] does not compare it"
  fi
  want=$(pin_trivy)
  if ! has trivy; then
    need "trivy ${want:-?} not on PATH — [81] container and IaC scan"
  else
    have=$(trivy --version 2>/dev/null | awk '/^Version:/ { print $2; exit }')
    [ -n "$want" ] && [ "$have" = "$want" ] \
      || need "trivy ${have:-unknown} found, scripts/check-container-iac-scan.mjs pins ${want:-?} — [81] compares exactly"
  fi
  want=$(pin_pnpm)
  if has pnpm; then
    have=$(pnpm --version 2>/dev/null)
    [ "$have" = "$want" ] \
      || warn "pnpm ${have:-unknown} found, package.json packageManager pins ${want:-?}; no gate compares it"
  fi

  # Node capabilities, probed rather than inferred from a version number.
  if has node; then
    local probe
    probe=$(mktemp -d "${TMPDIR:-/tmp}/bp-preflight.XXXXXX") || probe=""
    if [ -n "$probe" ]; then
      printf 'const n: number = 1;\nconsole.log(n);\n' > "$probe/probe.ts"
      [ "$(node "$probe/probe.ts" 2>/dev/null)" = "1" ] \
        || need "node $(node --version) cannot run .ts files directly — node --test on .ts in [9], [19], [19b], [32]"
      rm -f "$probe/probe.ts"
      rmdir "$probe"
    fi
    node -e "process.exit(typeof require('node:path').matchesGlob === 'function' ? 0 : 1)" 2>/dev/null \
      || need "node $(node --version) has no path.matchesGlob — [71] self-host env passthrough test"
  fi

  # Docker: CLI, a reachable daemon and the compose v2 plugin.
  if ! has docker; then
    need "docker not on PATH — [17], [60], [71], [98]"
  else
    bounded 15 docker info >/dev/null 2>&1 \
      || need "docker daemon not reachable (docker info failed) — [17], [60], [71], [98]"
    docker compose version >/dev/null 2>&1 \
      || need "docker compose v2 plugin missing — [71], [98]"
  fi
}

check_trees() {
  local p
  # Installed dependency trees (pnpm install --frozen-lockfile at the root;
  # cd backend && npm ci). File tests only, so this works with node absent.
  for p in \
    "node_modules/typescript/package.json|root typescript — [5a], [6], [35], [41]–[57], [75], [85]–[93]" \
    "node_modules/pg/package.json|root pg — [17], [60]" \
    "node_modules/@electric-sql/pglite/package.json|root pglite — [6], [8], [17], [60], [73], [83]" \
    "node_modules/.bin/tsx|root tsx — [21] outcome claims, marketing contracts" \
    "backend/node_modules/.bin/prisma|backend prisma — [6], [60]" \
    "backend/node_modules/.bin/jest|backend jest — [17], [75], [84]" \
    "backend/node_modules/.bin/nest|backend nest — [6], [26]" \
    "backend/node_modules/.bin/eslint|backend eslint — [15a]" \
    "backend/node_modules/.bin/ts-node|backend ts-node — [71], [82], [83]" \
    "apps/portal/node_modules/.bin/vite|portal vite — [21], [32], [71], [76]" \
    "apps/portal/node_modules/.bin/vitest|portal vitest — [21]" \
    "apps/portal/node_modules/.bin/eslint|portal eslint — [15b], [59], [70]" \
    "apps/portal/node_modules/.bin/tsc|portal tsc — [9], [70]" \
    "apps/portal/node_modules/.bin/playwright|portal playwright — [21], [32], [70], [71]" \
    "apps/marketing/node_modules/.bin/next|marketing next — [21], [76]" \
    "packages/shared/node_modules/.bin/tsc|shared tsc — [23]"; do
    [ -e "${p%%|*}" ] || need "${p%%|*} missing (${p#*|}); run the repository installs"
  done
  # Gate [17] and [94] look this exact store directory up by name.
  local tslib=""
  [ -d node_modules/.pnpm ] && for p in node_modules/.pnpm/tslib@2.8.1*; do
    [ -d "$p" ] && tslib="$p" && break
  done
  [ -n "$tslib" ] || need "node_modules/.pnpm/tslib@2.8.1* missing — [17] w2-01a runner, [94] mutation NODE_PATH"

  # A Chromium build matching the portal's Playwright.
  if has node && [ -e apps/portal/node_modules/.bin/playwright ]; then
    local chromium
    chromium=$(cd apps/portal && node -e "
      const { createRequire } = require('node:module');
      const r = createRequire(process.cwd() + '/package.json');
      const pw = r(r.resolve('@playwright/test'));
      console.log(pw.chromium.executablePath());" 2>/dev/null)
    [ -n "$chromium" ] && [ -x "$chromium" ] \
      || need "Playwright Chromium for the portal's @playwright/test not installed — [21], [32], [71] (pnpm --filter @brightpath/portal exec playwright install chromium)"
  fi
}

check_repository() {
  has git || return 0
  if [ "$(git rev-parse --is-inside-work-tree 2>/dev/null)" != "true" ]; then
    need "not inside a git work tree — the gates bind HEAD and the tree"
    return 0
  fi
  local dirty
  dirty=$(GIT_OPTIONAL_LOCKS=0 git status --porcelain=v2 --untracked-files=all 2>/dev/null | head -5)
  [ -z "$dirty" ] || need "working tree is not clean (first entries: $(printf '%s' "$dirty" | awk '{ print $NF }' | tr '\n' ' ')) — [6] --require-clean, the PASS receipt wrapper"
  [ "$(git config core.hooksPath 2>/dev/null)" = ".husky" ] \
    || need "git core.hooksPath is not .husky — [13] (pnpm install runs the prepare script that sets it)"
  local base=""
  git rev-parse --verify --quiet origin/dev >/dev/null && base=origin/dev
  [ -z "$base" ] && git rev-parse --verify --quiet dev >/dev/null && base=dev
  if [ -z "$base" ]; then
    need "neither origin/dev nor dev resolves — [69] migration order, [94] mutation scope"
  elif ! git merge-base HEAD "$base" >/dev/null 2>&1; then
    need "no merge base between HEAD and $base — [69], [94]"
  fi
  git cat-file -e '6ce6f5b2da^{commit}' 2>/dev/null \
    || need "commit 6ce6f5b2da is not in this clone — [98] provider limiter test (fetch full history)"
  git cat-file -e '1033ef052^{commit}' 2>/dev/null \
    || need "commit 1033ef052 is not in this clone — [41] K14 reconciliation freshness reads its brief (fetch full history)"
  git cat-file -e 'ad4df21bda^{commit}' 2>/dev/null \
    || need "commit ad4df21bda (TRUST-R2) is not in this clone — [6] owner signature tools' show path checks ancestry (fetch full history)"
  [ -x /usr/bin/ssh-keygen ] \
    || need "/usr/bin/ssh-keygen missing — [6] owner signature tool tests create disposable signing keys"
  if [ "$(git rev-parse --is-shallow-repository 2>/dev/null)" = "true" ]; then
    warn "shallow clone: [73] prints a NOTE and does not verify the migration population against 68076acae8"
  else
    git cat-file -e '68076acae8^{commit}' 2>/dev/null \
      || need "commit 68076acae8 is not in this clone — [73] migration population source"
  fi

  # Gate [28]: the canonical backend receipt must match this HEAD and tree.
  # `check` reads git and files only; GIT_OPTIONAL_LOCKS=0 keeps git status from
  # refreshing the index. Never call `run` here: it deletes the receipt first.
  if has node; then
    local out
    out=$(GIT_OPTIONAL_LOCKS=0 node scripts/canonical-backend-verification.mjs check 2>&1)
    [ $? -eq 0 ] || need "canonical backend receipt is missing or stale for this commit and tree — [28]; run: node scripts/canonical-backend-verification.mjs run
      $(printf '%s\n' "$out" | grep -m1 'FAIL')"
  fi
}

check_machine() {
  # Both Playwright web servers bind fixed ports with reuse disabled under CI=true.
  local port
  for port in 8080 3000; do
    if (exec 3<>"/dev/tcp/127.0.0.1/$port") 2>/dev/null; then
      need "port $port on 127.0.0.1 is in use — [21], [32] start their own server there"
    fi
  done
  # Gate [60]'s Supabase tier refuses to run while another job holds this lock.
  local lock_base=${BP_STACK_LOCK_BASE:-/private/tmp}
  [ -d "$lock_base" ] || lock_base=${TMPDIR:-/tmp}
  local lock=${BP_STACK_LOCK_DIR:-$lock_base/bp-supabase-stack.lock}
  [ -e "$lock" ] && need "$lock exists — [60] refuses to replace another job's Supabase stack (remove it if no job is running)"
  if has docker && bounded 15 docker info >/dev/null 2>&1; then
    docker image inspect postgres:17-alpine >/dev/null 2>&1 \
      || warn "image postgres:17-alpine not present; [17] and [60] will pull it, which needs the registry"
  fi
  return 0
}

report() {
  local item
  if [ "${#WARNINGS[@]}" -gt 0 ]; then
    echo "Preflight warnings (not fatal; the named gate still runs as before):"
    for item in "${WARNINGS[@]}"; do echo "  - $item"; done
  fi
  if [ "${#MISSING[@]}" -gt 0 ]; then
    echo "FAIL: preflight found ${#MISSING[@]} missing precondition(s); each one makes a later gate fail:"
    for item in "${MISSING[@]}"; do echo "  - $item"; done
    return 1
  fi
  echo "PASS: every tool, pin, dependency tree, receipt and repository precondition is present."
  return 0
}

selftest() {
  # INV-VERIFY-001: prove the detectors fire before the real check certifies.
  # Run the real check with a PATH that holds only the shell utilities this
  # script itself uses, and require that it fails and names each tool.
  local self tools out status t missing_names=""
  self="$(pwd -P)/scripts/ci-local-gates-preflight.sh"
  tools=$(mktemp -d "${TMPDIR:-/tmp}/bp-preflight-selftest.XXXXXX") || {
    echo "FAIL: preflight selftest could not create a scratch PATH"; return 1; }
  for t in bash env awk tr head cut grep mktemp rm cat; do
    if command -v "$t" >/dev/null 2>&1; then ln -s "$(command -v "$t")" "$tools/$t"; fi
  done
  out=$(PATH="$tools" "$tools/bash" "$self" 2>&1)
  status=$?
  for t in bash env awk tr head cut grep mktemp rm cat; do rm -f "$tools/$t"; done
  rmdir "$tools"
  if [ "$status" -eq 0 ]; then
    echo "FAIL: preflight selftest: an empty tool PATH was accepted"
    printf '%s\n' "$out"
    return 1
  fi
  for t in git python3 node npm npx pnpm deno dart flutter java ruby perl semgrep trivy docker shellcheck; do
    grep -q "^  - $t " <<<"$out" || missing_names="$missing_names $t"
  done
  grep -q "^  - lua or luajit " <<<"$out" || missing_names="$missing_names lua"
  if [ -n "$missing_names" ]; then
    echo "FAIL: preflight selftest: the report did not name:$missing_names"
    printf '%s\n' "$out"
    return 1
  fi
  echo "PASS: preflight selftest (an empty tool PATH is refused and every required tool is named)"
  return 0
}

case "${1:-}" in
  '') check_tools; check_trees; check_repository; check_machine; report ;;
  --selftest) [ "$#" -eq 1 ] && selftest ;;
  *) echo "usage: bash scripts/ci-local-gates-preflight.sh [--selftest]" >&2; exit 2 ;;
esac
