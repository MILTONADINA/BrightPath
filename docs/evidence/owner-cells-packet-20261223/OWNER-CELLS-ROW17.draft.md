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

What a signature does and does not do to the running product:

- It activates nothing for production. In a release-restricted runtime
  (production, any hosted build, and any runtime whose environment marker is
  missing or unknown) the four subject operations stay refused until a signed
  release manifest names them (ADR-007).
- Outside a release-restricted runtime it does switch something on. Where
  `NODE_ENV` is `development` or `test` and no Vercel marker is set, the four
  subject operations (`LOCALE_SUBJECT_CREATE`, `LOCALE_SUBJECT_SUPERSEDE`,
  `LOCALE_SUBJECT_ARCHIVE`, `LOCALE_SUBJECT_READ`) are admitted with no signed
  manifest by any code that holds your signed commit, because its code table
  reads `APPLIES`. This is rule ADM-1 (`features/feature-24-locale-policy.md`),
  which is PROVISIONAL (ledger BM-057): you have not confirmed it yet.
- It grants no authority to any person, role or school. A caller still needs
  the capability the route requires. For creating, superseding, archiving and
  reading in force a subject, the school administrator's current role grant at
  that school already holds it (LG-5, PROVISIONAL).
- It changes no release profile, key, boot policy, host, school policy (LB-07)
  or privacy addendum, and signs no other receipt: PROFILE-R2 stays DRAFT.
- It does not claim the offline or restart clauses of AC-005:
  FIRST_SCHOOL_PORTAL_V1 section 6 is online-only, so the degraded-network half
  applies.

In every runtime, while the two cells read `PENDING` every subject operation is
refused; once they read `APPLIES` the cells are no longer a reason to refuse.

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

AC-005, portal, degraded network on `SubjectVersionsPage.tsx` (the test and the
dev commit that holds it):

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
if the register or the code table no longer has the bytes it had when this text was drafted:

| File | sha256 |
| --- | --- |
| `docs/evidence/owner-cells-packet-20261223/cells.patch` | `51ba3e3e489c6f99ebfa52baea3891d05b79f98cc3a1589093aeb918c14dfba4` |
| `docs/evidence/owner-cells-packet-20261223/rebind.patch` | `2cfa455344f91c2f52ad752c933d6ff45c73fe81de71ac44295c1d169081ced2` |
| `docs/evidence/owner-cells-packet-20261223/refresh-coverage-pin.py` | `446cda96aba2ede2c9ffc580f8e0e5f59fa3722cbcf71d922f7c201b60b03c1b` |
| `docs/evidence/owner-cells-packet-20261218/refresh-register-pin.py` | `68540346a3a1d8ede511b51b8e40edc98f7d03f52c6a4e7ed7fb3e9a5bee7e5e` |
| `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv (before cells.patch)` | `daf290e3affc43b2b18f0f15dafa224fc3aa521bd82a171b030510176a36a6d2` |
| `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv (after cells.patch)` | `1379311c330f471aef71c7d9d784bbd2edac19ef4bdf5869578a53dc30d6f01c` |
| `backend/src/locale-policy/locale-policy-operations.catalogue.ts (before cells.patch)` | `a574a86380b74a237f281b1a33f3f5a559a4ab5ede0dfc9ff70649a74de43eea` |
| `backend/src/locale-policy/locale-policy-operations.catalogue.ts (after cells.patch)` | `7877703f3c628dc6ed69cd0b20f5f4246dc335f7f76d38ddc80fc2da09581941` |

## What the signed commit holds, and what follows

The owner's signed commit holds three files and nothing else: the signed copy of
this text, the register and
`backend/src/locale-policy/locale-policy-operations.catalogue.ts`
(`cells.patch`). Engineering then runs
`docs/evidence/owner-cells-packet-20261223/apply-after-owner-decision.sh`, which
verifies that commit before it writes anything, rebinds what derives from the two
cells (`rebind.patch`, digest pins and generated files) and runs its checks.
