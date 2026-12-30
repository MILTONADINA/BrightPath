# Custody-claim approval record — 2026-12-20

## What landed and why

`docs/architecture/native-release-profile-approval.json` did not exist until now. It is the
always-read claim source for `scripts/verify-session-custody-claims.mjs` (INV-SEC-022). With the
record absent, a plain run sees zero claims and prints `custodyAccepted=false` — the disagreement
`roadmap/score-audit-20261217.md` §2c flagged against
`ADR-012-NATIVE-SESSION-CUSTODY.md`'s `Status: Accepted`, and the named mover for roadmap item 35
("Drops to 62 if verify-session-custody-claims.mjs keeps custodyAccepted=false").

Before: `Custody claims verified: 0 claim(s), custodyAccepted=false.`
After:  `Custody claims verified: 1 claim(s), custodyAccepted=true.` (rc=0)

## The record's two axes — only the first is due now

1. **Custody-design acceptance — ACCEPTED, recorded here.** The owner signed ADR-012 Amendment A2
   on 2026-12-13 (`docs/product/owner-decisions/OWNER-IDENTITY-001-NATIVE-CUSTODY.md`), accepting
   `TM-NATIVE-SESSION-CUSTODY` and `ADR-012` as custody evidence under INV-SEC-022. Hence
   `session_custody_adr_status: "accepted"`, `session_custody_adr: "ADR-012"`,
   `session_custody_threat_model: "TM-NATIVE-SESSION-CUSTODY"`, `approved_by: "Milton Adina"`,
   `approval_date: "2026-12-13"`. The verifier's registry confirms all three independently: the
   INV-SEC-022 clause is landed in PLATFORM_INVARIANTS_SPEC.md, ADR-012's first Status is Accepted
   with `Custody-Evidence: INV-SEC-022`, and the TM's first Status is Accepted.

2. **Release-profile approval — PENDING.** The A2 receipt: "No native release-profile approval is
   signed here. A second owner signature is needed after the activation evidence exists." That
   evidence is incomplete: the newest device run
   (`docs/evidence/native/device-android-nokia-6-1-plus-20261207.md`, round 6, 2026-12-08) is
   PARTIAL — D2/D6 FAIL (O10 leg + execution budget), D1/D3/D4/D5/D7 NOT RUN against the full
   closing rule. So `status: "pending"`, and `check-native-release-approval.sh` (the store-build
   gate, INV-VERIFY-082) stays closed: run against this record it reports exactly one problem,
   `status must be exactly "approved"`. When the D-leg evidence completes and the owner signs the
   second signature, this field flips to `"approved"` and `nativeReleaseEnabled` becomes true.

## What this does NOT claim

No activation, no store build, no device-journey closure. The F/D profile-evidence obligations are
unchanged; the closed store gate and `nativeReleaseEnabled=false` are the honest current state.

## Executed proof (this clone, base 38bdc9d133, 2026-12-20 CST)

- `node scripts/verify-session-custody-claims.mjs` → `1 claim(s), custodyAccepted=true`, rc=0.
- `NATIVE_RELEASE_PROFILE=native-android-production bash scripts/check-native-release-approval.sh`
  → one problem `status must be exactly "approved"`, rc=1 (the pending axis, as documented).
- `node --test scripts/verify-session-custody-claims.test.mjs` → 11 pass, 0 fail.
- `node --test scripts/session-custody-channel-policy.test.mjs` → 0 fail.
- `node --test scripts/sign-owner-receipt.test.mjs` → 32 pass, 0 fail (its record-absent assertion
  runs against a sandbox fixture, not the real tree).
- `bash scripts/test-flutter-workflow-guards.sh` (real root) → `0 failures`, rc=0.
- `node --test scripts/g62-flutter-workflow.test.mjs` → 0 fail.
