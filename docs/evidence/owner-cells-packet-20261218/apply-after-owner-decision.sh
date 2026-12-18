#!/usr/bin/env bash
# Apply the three first-school register cells AFTER the owner's signed decision.
#
# Engineering runs this, never before the owner has run
#   python3 scripts/sign-owner-receipt.py OWNER-CELLS-1218 ACCEPT --allowed-signers <path>
# in the owner's own terminal. It applies cells.patch and runs every check the
# change needs, stopping at the first failure and restoring the tree it started
# from (a local commit it made is undone). It signs nothing, pushes
# nothing, calls no hosted service and opens no pull request. Run from the
# repository root. Optional: --allowed-signers <absolute owner-supplied path>.
#
# INV-AUTHZ-323: never trusts the receipt's Status line. It applies only when
# scripts/owner-cells-accept.py gate verifies that the commit which wrote the
# ACCEPT carries a valid SSH signature of the owner key and that cells.patch,
# the register-pin helper and the pre-patch register are the exact bytes the
# signed receipt names; any other state refuses with a reason, before any write.
set -u

PACKET=docs/evidence/owner-cells-packet-20261218
RECEIPT=docs/product/receipts/OWNER-CELLS-FIRST-SCHOOL-20261218.draft.md
BRIEF_COMMIT=1033ef052
# docs/architecture/BLUEPRINT_RECONCILIATION.json after the refresh, from the scratch proof.
LEDGER_SHA256=f05ee70054ba448629ccd60081eba7cbff2cdc72b5d7c0fb68b61963d1f1e657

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

step "1. the owner's signed decision, bound to these exact bytes"
verifier=(python3 -I scripts/owner-cells-accept.py gate)
if [ "$#" -gt 0 ]; then
  [ "$#" -eq 2 ] && [ "$1" = "--allowed-signers" ] || stop "usage: $0 [--allowed-signers <path>]; nothing applied"
  verifier+=(--allowed-signers "$2")
fi
"${verifier[@]}" || stop "$RECEIPT has no verified owner-signed ACCEPT for these bytes; nothing applied"

step "2. a clean tree and the reconciliation's brief commit"
[ -z "$(git status --porcelain=v1 --untracked-files=all)" ] || stop "the working tree is not clean; nothing applied"
git cat-file -e "${BRIEF_COMMIT}^{commit}" 2>/dev/null \
  || stop "commit $BRIEF_COMMIT is missing (shallow clone?): run 'git fetch --unshallow origin' first; nothing applied"

step "3. apply cells.patch and refresh the Blueprint ledger's register pin"
run git apply --check "$PACKET/cells.patch"
head0=$(git rev-parse HEAD) || stop "cannot read HEAD; nothing applied"
written=yes
run git apply "$PACKET/cells.patch"
# The ledger is one 3.9 MB JSON line, so the patch does not carry it: its single
# register pin and manifest_id are refreshed by the reviewed helper and the
# result must be the exact bytes the scratch proof produced.
run python3 "$PACKET/refresh-register-pin.py" --root .
ledger=$(python3 -c 'import hashlib,sys; print(hashlib.sha256(open(sys.argv[1],"rb").read()).hexdigest())' \
  docs/architecture/BLUEPRINT_RECONCILIATION.json) || stop "cannot hash the ledger"
[ "$ledger" = "$LEDGER_SHA256" ] || stop "ledger is $ledger, expected $LEDGER_SHA256 (the base moved: regenerate the packet)"
git diff --stat

step "4. reconciliation, Blueprint pins and task catalogue"
run python3 docs/product/release-profiles/k14-tools/reconcile.py --check
run python3 scripts/masterpiece/blueprint_reconciliation.py --structure
run python3 scripts/masterpiece/build_blueprint_task_catalog.py --check
run python3 -m pytest -q docs/product/release-profiles/k14-tools/test_atomic_register.py

step "4b. one local commit (the receipt tests clone committed files); undone by any later STOP; nothing is pushed"
message=$(mktemp) || stop "mktemp failed"
cat > "$message" <<'MSG'
docs(owner-cells): apply the three first-school register cells after the owner's signed receipt

Applies docs/evidence/owner-cells-packet-20261218/cells.patch and refreshes the
Blueprint ledger's register pin. The owner's ACCEPT of OWNER-CELLS-1218 settled
BP-INVITATION-ISSUE-001 AC-005 and BP-ACADEMIC-LEVEL-001 AC-005/AC-006 APPLIES.
Enables nothing: operations still need a signed release manifest.
MSG
run git add -A
run git commit -q -F "$message"
rm -f "$message"
echo "local commit $(git rev-parse --short HEAD); any later STOP resets to $head0, removing it"

step "5. receipt tests and PROFILE-R2 pins"
run node --test scripts/sign-owner-receipt.test.mjs
run node --test scripts/owner-cells-packet.test.mjs
r2=$(python3 scripts/sign-owner-receipt.py PROFILE-R2 show) || stop "PROFILE-R2 show failed"
if printf '%s\n' "$r2" | grep -q ' pinned [0-9a-f]\{12\} now '; then
  printf '%s\n' "$r2" | grep ' pinned '
  stop "PROFILE-R2 section 5 pins are stale after the patch"
fi
echo "PROFILE-R2 pins current (section 8 still holds its signature, by design)"

step "6. backend: the INV-AUTHZ-191 journey (now ADMITTED) and the applicability pins"
(
  cd backend || exit 1
  npx jest src/release-authority/first-school-journey-cells.inv-authz-191.spec.ts \
    src/identity/identity-FR-005-FR-008.spec.ts src/locale-policy/locale-policy.FR-008.spec.ts \
    src/locale-policy/locale-policy.AC-005.replay.spec.ts src/locale-policy/locale-policy.AC-006.school-date.spec.ts \
    src/identity/platform-administrator-invitation.BP-INVITATION-ISSUE-001.spec.ts \
    src/release-authority/runtime-operation-admission.helper.spec.ts \
    src/release-authority/manifest-admission-class.inv-authz-190.spec.ts \
    src/release-authority/staging-boot-policy.loader.spec.ts || exit 1
  npx jest -c jest.repo-contract.config.js \
    src/identity/identity-feature-21-fr-008-applicability.repo-contract.test.ts \
    src/locale-policy/feature-24-fr-008-applicability.repo-contract.test.ts \
    src/common/full-platform-coverage-register.repo-contract.test.ts
)
status=$?
[ "$status" -eq 0 ] || stop "backend tests exited $status"

step "7. spec traceability"
run node scripts/check-spec-traceability.mjs

written=""
echo
echo "ALL GREEN: the three cells read APPLIES in local commit $(git rev-parse --short HEAD). Nothing is enabled until a signed manifest names the operations."
echo "Push the branch holding the owner's signed commit and this local commit, and open the pull request to dev for review."
