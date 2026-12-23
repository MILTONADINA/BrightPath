#!/usr/bin/env bash
# Rebind what derives from register row 17 AFTER the owner's signed commit.
#
# Engineering runs this, never before the owner has run
#   python3 scripts/sign-owner-receipt.py OWNER-CELLS-ROW17 ACCEPT --allowed-signers <path>
# in the owner's own terminal. That signed commit already holds the receipt, the
# register and the code table. This script writes neither the register nor a
# receipt: it applies rebind.patch, refreshes digest pins and generated files,
# commits locally and runs the checks, stopping at the first failure and
# restoring the tree it started from. It signs nothing, pushes nothing, calls no
# hosted service and opens no pull request. Run from the repository root.
# It takes no argument: the owner's key is the one committed in the repository
# (OWNER_FINGERPRINT), never a signers file the caller supplies.
#
# INV-AUTHZ-323 method: never trusts the receipt's Status line. Any state the
# verifier does not accept refuses with a reason, before any write.
set -u

PACKET=docs/evidence/owner-cells-packet-20261223
RECEIPT=docs/product/receipts/OWNER-CELLS-ACADEMIC-SUBJECT-20261223.md
BRIEF_COMMIT=1033ef052

# Read what the commits hold, never substitutes: no replace refs, grafts or commit-graph.
export GIT_NO_REPLACE_OBJECTS=1 GIT_GRAFT_FILE=/dev/null/none
n=${GIT_CONFIG_COUNT:-0}
export "GIT_CONFIG_KEY_$n=core.commitGraph" "GIT_CONFIG_VALUE_$n=false" GIT_CONFIG_COUNT=$((n + 1))

written=""
head0=""
stop() {
  if [ -n "$written" ]; then
    # The tree was clean (untracked files included) at HEAD $head0 before the first
    # write, so this restores exactly that state; ignored files are left alone.
    git reset -q --hard "$head0" && git clean -fdq
    echo "STOP: $1; the tree is restored to $head0 and nothing is committed"
  else
    echo "STOP: $1"
  fi
  exit 1
}
step() { echo; echo "== $1"; }
run() {
  "$@"
  status=$?
  [ "$status" -eq 0 ] || stop "'$*' exited $status"
}

root=$(git rev-parse --show-toplevel 2>/dev/null) || stop "not inside a git repository"
cd "$root" || stop "cannot enter $root"

step "1. the owner's signed commit, bound to these exact bytes"
[ "$#" -eq 0 ] || stop "usage: $0 (takes no argument); nothing applied"
# The verifier runs as the signing commit holds it (HEAD when no commit added the
# receipt), never as the working tree does: a hidden edit there is not executed.
signed=$(git log --diff-filter=A --format=%H -n 1 HEAD -- "$RECEIPT") || stop "cannot read history; nothing applied"
code=$(mktemp -d) || stop "mktemp failed"
git cat-file blob "${signed:-HEAD}:$PACKET/verify-owner-commit.py" > "$code/verify-owner-commit.py" \
  || stop "cannot read the committed verifier; nothing applied"
python3 -I "$code/verify-owner-commit.py" gate --root "$root"
verified=$?
rm -f "$code/verify-owner-commit.py"
rmdir "$code"
[ "$verified" -eq 0 ] || stop "$RECEIPT has no verified owner-signed ACCEPT for these bytes; nothing applied"

step "2. a clean tree, the signed cells still present, and the reconciliation's brief commit"
[ -z "$(git status --porcelain=v1 --untracked-files=all)" ] || stop "the working tree is not clean; nothing applied"
git apply --reverse --check "$PACKET/cells.patch" \
  || stop "the signed register and code-table change is no longer present; nothing applied"
git cat-file -e "${BRIEF_COMMIT}^{commit}" 2>/dev/null \
  || stop "commit $BRIEF_COMMIT is missing (shallow clone?): run 'git fetch --unshallow origin' first; nothing applied"

step "3. apply rebind.patch, then refresh digest pins and generated files"
git apply --check "$PACKET/rebind.patch" || stop "rebind.patch does not apply (the base moved); nothing applied"
head0=$(git rev-parse HEAD) || stop "cannot read HEAD; nothing applied"
written=yes
run git apply "$PACKET/rebind.patch"
run python3 docs/evidence/owner-cells-packet-20261218/refresh-register-pin.py --root .
run python3 "$PACKET/refresh-coverage-pin.py" --root .
run python3 scripts/masterpiece/build_blueprint_task_catalog.py --write
run python3 docs/product/release-profiles/k14-tools/reconcile.py --write
run node scripts/vendor-backend-jest-inputs.mjs --write
run node scripts/profile-r2-per-id-traceability.mjs --write
git diff --stat

step "4. reconciliation, Blueprint pins, task catalogue and vendored inputs"
run python3 docs/product/release-profiles/k14-tools/reconcile.py --check
run python3 scripts/masterpiece/blueprint_reconciliation.py --structure
run python3 scripts/masterpiece/build_blueprint_task_catalog.py --check
run node scripts/vendor-backend-jest-inputs.mjs --check
run node scripts/profile-r2-per-id-traceability.mjs --check
run python3 -m pytest -q -p no:cacheprovider docs/product/release-profiles/k14-tools/test_atomic_register.py

step "4b. one local commit (the receipt tests clone committed files); undone by any later STOP; nothing is pushed"
message=$(mktemp) || stop "mktemp failed"
cat > "$message" <<'MSG'
docs(owner-cells): rebind what derives from register row 17 after the owner's signed commit

Applies docs/evidence/owner-cells-packet-20261223/rebind.patch and refreshes the
register digest pins and generated files. The owner's signed commit of
OWNER-CELLS-ROW17 settled BP-ACADEMIC-SUBJECT-001 AC-005 and AC-006 APPLIES.
Enables nothing for production: in a release-restricted runtime the subject
operations still need a signed release manifest. Elsewhere ADM-1 (PROVISIONAL,
ledger BM-057) admits them.
MSG
run git add -A
run git commit -q -F "$message"
rm -f "$message"
echo "local commit $(git rev-parse --short HEAD); any later STOP resets to $head0, removing it"

step "5. signing tool, packet and reconciliation tests"
run node --test scripts/sign-owner-receipt.test.mjs
run node --test scripts/owner-cells-packet.test.mjs
run node --test scripts/owner-cells-row17-packet.test.mjs
run node --test scripts/k14-reconciliation-freshness.test.mjs
echo "PROFILE-R2 section 5 pins that now need a re-bind (a draft receipt; not edited here):"
python3 scripts/sign-owner-receipt.py PROFILE-R2 show | grep ' pinned ' || echo "  none"

step "6. backend: subject operations now pass their cell term"
(
  cd backend || exit 1
  npx jest src/release-authority/first-school-journey-cells.inv-authz-191.spec.ts \
    src/locale-policy/locale-policy.ADM-1.non-restricted-admission.spec.ts \
    src/locale-policy/feature-24-fr-004-audit-atomicity.spec.ts \
    src/release-authority/manifest-admission-class.inv-authz-190.spec.ts \
    src/release-authority/runtime-operation-admission.helper.spec.ts \
    src/locale-policy/locale-policy.FR-008.spec.ts \
    src/locale-policy/locale-policy.AC-005.replay.spec.ts \
    src/locale-policy/locale-policy.AC-006.school-date.spec.ts || exit 1
  npx jest -c jest.repo-contract.config.js \
    src/locale-policy/feature-24-fr-008-applicability.repo-contract.test.ts \
    src/common/full-platform-coverage-register.repo-contract.test.ts
)
status=$?
[ "$status" -eq 0 ] || stop "backend tests exited $status"

step "7. spec traceability"
run node scripts/check-spec-traceability.mjs

written=""
echo
echo "ALL GREEN: row 17 AC-005 and AC-006 read APPLIES; local commit $(git rev-parse --short HEAD)."
echo "Production is unchanged: a release-restricted runtime still needs a signed manifest. Elsewhere ADM-1 admits the four subject operations."
echo "Push the branch holding the owner's signed commit and this local commit, and open the pull request to dev for review."
