# Owner receipt: register row 17 cells of BP-ACADEMIC-SUBJECT-001 (BP-GLOBAL-AC-005 / -006)

Status: DRAFT, NOT SIGNED.
Signer (if signed): Milton Adina (accountable owner, OWNER-DOC-001), only through
`python3 scripts/sign-owner-receipt.py OWNER-CELLS-ROW17 ACCEPT|REJECT` in the
owner's own terminal. Drafted 2026-12-23 by a cloud builder session; no agent
signs it or runs a signing mode. This text is a draft until a signed copy of it
exists at `docs/product/receipts/OWNER-CELLS-ACADEMIC-SUBJECT-20261223.md`.

## What a signature attests

Rule STRUCT-GLOBAL-AC-PENDING (OWNER-ONLY;
`features/feature-24-locale-policy.md`) reserves these cell values to the owner.
ACCEPT attests `APPLIES` for exactly these two cells of
`docs/product/PRODUCT_REQUIREMENT_REGISTER.csv`; REJECT keeps both `PENDING`:

| Register line | Row | Criterion | Now | ACCEPT records |
| --- | --- | --- | --- | --- |
| 6 | `BP-ACADEMIC-SUBJECT-001` (profile row 17) | `BP-GLOBAL-AC-005` | PENDING | APPLIES |
| 6 | `BP-ACADEMIC-SUBJECT-001` (profile row 17) | `BP-GLOBAL-AC-006` | PENDING | APPLIES |

`APPLIES` means the criterion governs the row and its evidence is owed; it is
not an exclusion and it is not a statement that the evidence is complete.

A signature does nothing else:

- It activates nothing for production. No operation is admitted until a signed
  release manifest names it (ADR-007).
- It grants no authority to any person, role or school.
- It changes no release profile, key, boot policy, host, school policy (LB-07)
  or privacy addendum, and signs no other receipt: PROFILE-R2 stays DRAFT.
- It does not claim the offline or restart clauses of AC-005:
  FIRST_SCHOOL_PORTAL_V1 section 6 is online-only, so the degraded-network half
  applies.

The one thing that does change: once a signed manifest names them, the subject
operations are no longer refused because of these two cells, so a school can
then have subjects.

## Evidence

Review records (first review, second blind review, and their reconciliation).
All propose `APPLIES` for both cells (AGREE):

- `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT.json`
- `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT_K14.json`
- `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.json`
- `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.md`

The owner answered `APPLIES` to both on 2026-11-29 (questions 3 and 4), recorded
as provenance and not as a signature:

- `docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md`

AC-005, server (a lost response replays the first subject; no second row):

- `backend/src/locale-policy/locale-policy.AC-005.replay.spec.ts`

AC-005, portal, lost response only (it does not stand for the degraded network):

- `apps/portal/src/tests/pages/settings/locale-policy/LocalePolicy.AC-005.test.tsx`

AC-005, portal, degraded network on `SubjectVersionsPage.tsx`:

- EVIDENCE-DEGRADED-PORTAL: MISSING

The packet is not complete without that line. While it reads MISSING the signing
tool refuses to show or accept this item.

AC-006, server (the version in force is decided on the school's calendar date):

- `backend/src/locale-policy/locale-policy.AC-006.school-date.spec.ts`
- `supabase/migrations/tests/BP-ACADEMIC-SUBJECT-001.effective-dates.test.mjs`

AC-006, portal school-date screen test:

- `apps/portal/src/pages/settings/locale-policy/BP-GLOBAL-AC-006.school-date.test.tsx`

No money is involved in this row.

## Bound bytes

ACCEPT approves exactly these bytes and no others. The signing tool, the
verifier and the apply script refuse any other patch or helper bytes, and refuse
if the register no longer has the bytes it had when this text was drafted:

| File | sha256 |
| --- | --- |
| `docs/evidence/owner-cells-packet-20261223/cells.patch` | `51ba3e3e489c6f99ebfa52baea3891d05b79f98cc3a1589093aeb918c14dfba4` |
| `docs/evidence/owner-cells-packet-20261223/rebind.patch` | `2e12962f3582b014db9f60c5f813143f0990b01694e2d170759d89cce8acfc75` |
| `docs/evidence/owner-cells-packet-20261223/refresh-coverage-pin.py` | `446cda96aba2ede2c9ffc580f8e0e5f59fa3722cbcf71d922f7c201b60b03c1b` |
| `docs/evidence/owner-cells-packet-20261218/refresh-register-pin.py` | `68540346a3a1d8ede511b51b8e40edc98f7d03f52c6a4e7ed7fb3e9a5bee7e5e` |
| `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv (before cells.patch)` | `daf290e3affc43b2b18f0f15dafa224fc3aa521bd82a171b030510176a36a6d2` |

## What the signed commit holds, and what follows

The owner's signed commit holds three files and nothing else: the signed copy of
this text, the register and
`backend/src/locale-policy/locale-policy-operations.catalogue.ts`
(`cells.patch`). Engineering then runs
`docs/evidence/owner-cells-packet-20261223/apply-after-owner-decision.sh`, which
verifies that commit before it writes anything, rebinds what derives from the two
cells (`rebind.patch`, digest pins and generated files) and runs its checks.
