# Owner decision: three checklist boxes for the first school

Prepared 2026-12-18 by a cloud worker for Milton Adina (owner). Nothing here is
decided, signed or switched on. Only you can make this decision.

## The one question

Do the "works when the network is bad" rule (`BP-GLOBAL-AC-005`) and the
"school dates and money are right" rule (`BP-GLOBAL-AC-006`) apply to these
three parts of the first-school product?

| Part of the product | Rule | Today | If you say yes |
| --- | --- | --- | --- |
| A school administrator invites staff (and the platform operator invites the first administrator) — `BP-INVITATION-ISSUE-001`, profile row 10 | bad network (AC-005) | PENDING | APPLIES |
| The school's grade/level structure — `BP-ACADEMIC-LEVEL-001`, profile row 16 | bad network (AC-005) | PENDING | APPLIES |
| The school's grade/level structure — `BP-ACADEMIC-LEVEL-001`, profile row 16 | school dates (AC-006) | PENDING | APPLIES |

Both independent reviews and their reconciliation recommend yes for all
three. For row 16 you already answered yes in chat (PROFILE-R2 signing
questions 1 and 2); this makes that answer a signed record.

## What "yes" (APPLIES) means in practice

- These parts must behave honestly when the connection is bad, and the proof
  now exists (below). The first-school profile is online-only: nothing is
  saved on the device, so the "keeps working offline" half of the rule does
  not apply; the "says clearly what happened" half does.
- When you are offline, the screens say so and send nothing. If an answer is
  lost on the way back, the screen says "we could not confirm" and lets the
  user press Save again safely; nothing is ever saved twice. If the server
  refuses, the screen says why and that nothing was saved.
- Level structures take effect on the school's own calendar date, in the
  school's timezone (no money is involved in this row).
- These three boxes stop blocking the first-school journey. In a production
  test, the invite and level-structure steps are then allowed once a signed
  manifest names them (today they are refused only because of these boxes).

## What "yes" does NOT do

- It switches nothing on. Every operation still needs a signed release
  manifest (ADR-007). No key, host, school policy (LB-07), privacy decision
  or price changes.
- It does not sign PROFILE-R2; that receipt still has open work in its
  section 8.
- It does not decide row 17 (subjects), which keeps its two PENDING boxes.
- Saying yes for row 10 covers every route of that row: the school invite and
  its cancel in the portal, and the platform operator's first-administrator
  invite (which has no portal screen; it runs through the operator's tool).

## Evidence (all run by engineering before your decision)

- Level-structure screen, bad network: `apps/portal/src/pages/settings/locale-policy/BP-ACADEMIC-LEVEL-001.AC-005.degraded.test.tsx` (7 tests; break-and-restore proofs in the worker report).
- Staff invitation screen, bad network: `apps/portal/src/pages/identity/__tests__/BP-INVITATION-ISSUE-001.AC-005.degraded.test.tsx` (5 tests).
- Platform operator invitation (no screen; the operator tool): `deploy/selfhost/tests/first-school-onboarding.test.mjs` (2 new tests). The profile names no portal caller for this route (row 10's portal surface is the school invite above).
- Server side, same request retried after a lost answer gives one result: `backend/src/locale-policy/locale-policy.AC-005.replay.spec.ts`, `backend/src/identity/platform-administrator-invitation.BP-INVITATION-ISSUE-001.spec.ts`, `backend/src/identity/identity-invitation-pipeline.spec.ts`.
- School dates: `backend/src/locale-policy/locale-policy.AC-006.school-date.spec.ts`, `apps/portal/src/pages/settings/locale-policy/BP-GLOBAL-AC-006.school-date.test.tsx`.
- The ready change and its proof: `cells.patch` and `apply-after-owner-decision.sh` in this folder (proven end to end on a scratch copy).

## Your steps (about five minutes, on your own computer)

1. Get the branch: `git fetch origin feature/b80-cloud9-owner-cells-packet-20261218`
   then `git switch -c feature/owner-signature-receipts-20261218 FETCH_HEAD`
   (or switch to your existing `feature/owner-signature-receipts-*` branch if
   it already contains this branch).
2. Read what you would sign:
   `python3 scripts/sign-owner-receipt.py OWNER-CELLS-1218 show`
   It prints the receipt `docs/product/receipts/OWNER-CELLS-FIRST-SCHOOL-20261218.draft.md`,
   its fingerprint and the exact line your signature writes.
3. Decide, in your own Terminal, with your registered signing key:
   - Yes: `python3 scripts/sign-owner-receipt.py OWNER-CELLS-1218 ACCEPT --allowed-signers /absolute/path/to/allowed_signers`
     and type `ACCEPT OWNER CELLS 1218` when asked.
   - No: the same command with `REJECT`, typing `REJECT OWNER CELLS 1218`.
   You do not type any value by hand: ACCEPT writes "ACCEPTED BY THE OWNER"
   on the receipt's Status line, which records APPLIES for all three boxes.
   The tool makes one signed local commit and pushes nothing.
4. Push that branch (or ask the CTO to). Engineering then runs
   `bash docs/evidence/owner-cells-packet-20261218/apply-after-owner-decision.sh`.
   It does not trust the receipt's Status line: it refuses unless the commit
   that wrote ACCEPT carries a valid signature of your registered key and the
   receipt's "Bound bytes" table names the exact patch, helper and register
   bytes it would apply (`scripts/owner-cells-accept.py`). Any other bytes, or
   a register that changed after you signed, are refused and need a new receipt.

Later, when you sign PROFILE-R2, its owner block (section 9) row "Row 16
`BP-ACADEMIC-LEVEL-001` AC-005 / AC-006" is filled as
`APPLIES / APPLIES (receipt OWNER-CELLS-1218)`. PROFILE-R2 has no owner-block
row for row 10; the signed receipt above is that cell's durable record.
