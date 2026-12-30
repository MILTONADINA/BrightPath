#!/usr/bin/env bash
# Evidence snapshot: only the changed checker gate sections, not full CI.
# Run from the repository root.
set -uo pipefail
export TMPDIR=/Users/milto/.hermes/cache/scratch
fail=0
hr(){ printf "%s\n" "---"; }

node_test_floor() {
  _ntf_label="$1"; _ntf_file="$2"; _ntf_floor="$3"
  _ntf_out=$(node --test --test-reporter=tap "$_ntf_file" 2>&1)
  _ntf_status=$?
  _ntf_tests=$(printf '%s\n' "$_ntf_out" | awk '/^# tests [0-9]+$/ {print $3}' | tail -1)
  _ntf_pass=$(printf '%s\n' "$_ntf_out" | awk '/^# pass [0-9]+$/ {print $3}' | tail -1)
  _ntf_tests=${_ntf_tests:-0}; _ntf_pass=${_ntf_pass:-0}
  if [ "$_ntf_status" -ne 0 ] \
      || [ "$_ntf_tests" -lt "$_ntf_floor" ] \
      || [ "$_ntf_pass" -ne "$_ntf_tests" ]; then
    echo "FAIL: $_ntf_label (exit $_ntf_status, $_ntf_pass/$_ntf_tests, floor $_ntf_floor):"
    printf '%s\n' "$_ntf_out"
    return 1
  fi
  echo "PASS ($_ntf_pass/$_ntf_tests, floor $_ntf_floor)"
  return 0
}

echo "     INV-VERIFY-090 (row 84c): every Edge Function and control-plane operation enumerated from source has a"
echo "     typed release-catalogue row or a shrink-only allowlist entry; an empty walk fails closed."
node scripts/check-edge-control-plane-rows.mjs --selftest
[ $? -ne 0 ] && fail=1
node_test_floor 'edge and control-plane catalogue rows' scripts/edge-control-plane-rows.test.mjs 17
[ $? -ne 0 ] && fail=1
node scripts/check-edge-control-plane-rows.mjs
[ $? -ne 0 ] && fail=1

hr; echo "[45] Supabase edge writes must inspect the resolved error result."
echo "     INV-CONC-003: supabase-js resolves failed writes as { error }; it"
echo "     does not throw. The detector walks every deployable edge source,"
echo "     fails closed on a shrunken corpus, and is ratcheted at zero."
node scripts/scan-edge-unchecked-writes.mjs --selftest
[ $? -ne 0 ] && fail=1
node_test_floor 'edge unchecked-write detector proof' scripts/scan-edge-unchecked-writes.test.mjs 24
[ $? -ne 0 ] && fail=1
node scripts/scan-edge-unchecked-writes.mjs
[ $? -ne 0 ] && fail=1


hr; echo "[62] Every public table created by a migration enables RLS and a policy."
echo "     INV-TENANCY-010: replaying supabase/migrations in order, each public"
echo "     table needs ENABLE ROW LEVEL SECURITY, a CREATE POLICY, and a tenant_id"
echo "     column or a reasoned entry in the closed control-plane catalogue."
node_test_floor 'migration RLS lint mutation proof' scripts/check-migration-rls.test.mjs 70
[ $? -ne 0 ] && fail=1
node scripts/check-migration-rls.mjs --selftest && node scripts/check-migration-rls.mjs
[ $? -ne 0 ] && fail=1


hr; echo "[88] A write GRANT to authenticated is never gated only by a tenant predicate."
echo "     INV-AUTHZ-003: an RLS policy is only as strong as the GRANT beneath it."
echo "     tenant_id = get_user_tenant_id() is not a role gate: with INSERT/UPDATE"
echo "     /DELETE granted to authenticated any signed-in user writes any row of"
echo "     their own tenant through PostgREST and bypasses every controller and"
echo "     RBAC check. A revocation once covered three tables for anon and left the"
echo "     identical grant open for authenticated across ~178 tables, so the whole"
echo "     migration chain is replayed from empty and the FINAL privilege/policy"
echo "     state is judged, including ALL TABLES IN SCHEMA and default privileges."
node scripts/check-grant-before-rls.mjs --selftest
[ $? -ne 0 ] && fail=1
node_test_floor 'grant-before-RLS replay mutation proof' \
  scripts/check-grant-before-rls.test.mjs 17
[ $? -ne 0 ] && fail=1
node scripts/check-grant-before-rls.mjs
[ $? -ne 0 ] && fail=1

hr; echo "[86] A gate is proven able to fail before it is trusted."
echo "     INV-VERIFY-001: a checker's --selftest is the table of hostile cases that"
echo "     proves its detector fires. A gate that runs the checker without it, runs it"
echo "     only after the plain run, or masks its exit status has an enforcement"
echo "     branch nobody has ever seen. Six gates were in exactly that state (16, 30,"
echo "     35, 36, 37, 65) while gate [16]'s own comment claimed the scanner"
echo "     \"selftests itself before it certifies\"."
node_test_floor 'enforcement-removal ordering and inventory proof' scripts/checker-removal-wiring.test.mjs 15
[ $? -ne 0 ] && fail=1
node scripts/check-gate-mutation-proofs.mjs --selftest \
  && node scripts/check-gate-mutation-proofs.mjs
[ $? -ne 0 ] && fail=1


printf "SELECTED-CHECKER-GATES exit=%s\n" "$fail"
exit "$fail"
