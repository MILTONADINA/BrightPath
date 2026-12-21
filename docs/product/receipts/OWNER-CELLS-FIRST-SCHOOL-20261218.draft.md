# Owner receipt: three first-school register cells (BP-GLOBAL-AC-005 / -006)

Status: ACCEPTED BY THE OWNER 2026-12-20 CST — SIGNED (document decision only; activates nothing).

Draft status before the decision: DRAFT — NOT ACCEPTED, NOT SIGNED.
Signer (if signed): Milton Adina (accountable owner, OWNER-DOC-001), only through
`python3 scripts/sign-owner-receipt.py OWNER-CELLS-1218 ACCEPT|REJECT` in the
owner's own terminal. Drafted 2026-12-18 by a cloud worker session; no agent
signs it or runs a signing mode.

## The decision

Rule STRUCT-GLOBAL-AC-PENDING (OWNER-ONLY; `features/feature-24-locale-policy.md`
line 351, `features/feature-21-identity-relationships.md` "Global acceptance
applicability") reserves these cell values to the owner. ACCEPT records the
value `APPLIES` for exactly these three cells of
`docs/product/PRODUCT_REQUIREMENT_REGISTER.csv`; REJECT keeps all three
`PENDING`:

| Register line | Row | Criterion | Now | ACCEPT records |
| --- | --- | --- | --- | --- |
| 77 | `BP-INVITATION-ISSUE-001` (profile row 10) | `BP-GLOBAL-AC-005` | PENDING | APPLIES |
| 5 | `BP-ACADEMIC-LEVEL-001` (profile row 16) | `BP-GLOBAL-AC-005` | PENDING | APPLIES |
| 5 | `BP-ACADEMIC-LEVEL-001` (profile row 16) | `BP-GLOBAL-AC-006` | PENDING | APPLIES |

`APPLIES` means the criterion governs the row and its evidence is required; it
is not an exclusion. Both independent review records and the K14
reconciliation propose `APPLIES` for all three (AGREE). For row 16 this is the
answer the owner already gave to PROFILE-R2 signing questions 1 and 2
(recorded as provenance, not a signature); this receipt is its durable signed
form for row 16 only. Row 17 (`BP-ACADEMIC-SUBJECT-001`) is not decided here.

## What it does not do

It enables nothing. No operation is admitted until a signed release manifest
names it (ADR-007); no profile, key, boot policy, host, school policy (LB-07)
or privacy addendum changes. It signs no other receipt: PROFILE-R2 stays DRAFT
and its section 8 stays open. It does not claim the criterion's offline or
restart clauses: FIRST_SCHOOL_PORTAL_V1 section 6 is online-only, so only the
degraded-network half applies (K14 reason: "Online-only (LB-18, J-C23):
local-intent and restart clauses are vacuous; degraded-network half applies").

## Evidence (engineering, before the decision)

Packet: `docs/evidence/owner-cells-packet-20261218/OWNER-DECISION.md` (plain
language) and its evidence list.

- AC-005, row 16, portal screen: `apps/portal/src/pages/settings/locale-policy/BP-ACADEMIC-LEVEL-001.AC-005.degraded.test.tsx` (INV-AUTHZ-321); server same-intent replay: `backend/src/locale-policy/locale-policy.AC-005.replay.spec.ts`, `locale-policy.FR-006.spec.ts`.
- AC-006, row 16: `backend/src/locale-policy/locale-policy.AC-006.school-date.spec.ts` and `apps/portal/src/pages/settings/locale-policy/BP-GLOBAL-AC-006.school-date.test.tsx` (the version in force is decided on the school's calendar date; no money in this row).
- AC-005, row 10, school invitation issue and revoke (portal): `apps/portal/src/pages/identity/__tests__/BP-INVITATION-ISSUE-001.AC-005.degraded.test.tsx` (INV-AUTHZ-321).
- AC-005, row 10, platform administrator invitation (no portal caller of that route): the operator driver `deploy/selfhost/tests/first-school-onboarding.test.mjs` (INV-AUTHZ-322); server same-intent replay `backend/src/identity/platform-administrator-invitation.BP-INVITATION-ISSUE-001.spec.ts` and `identity-invitation-pipeline.spec.ts`.

ACCEPT for row 10 covers every route of that row: `POST /identity/invitations`,
`POST /identity/invitations/:id/revoke` and
`POST /platform/tenants/:tenantId/administrator-invitations`; for row 16, the
level-structure create, supersede and in-force read.

## Bound bytes

ACCEPT approves exactly these bytes and no others. The apply script and
`reconcile.py` refuse any other patch or helper bytes, and refuse to apply
unless the register still has the bytes it had when this receipt was drafted
(so a replay after the register changed is refused):

| File | sha256 |
| --- | --- |
| `docs/evidence/owner-cells-packet-20261218/cells.patch` | `abac258bbd9dabd195db90b406de2bcd226253a6055f846dda1a3e12d2961a6f` |
| `docs/evidence/owner-cells-packet-20261218/refresh-register-pin.py` | `68540346a3a1d8ede511b51b8e40edc98f7d03f52c6a4e7ed7fb3e9a5bee7e5e` |
| `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv (before cells.patch)` | `24595f512b21729dddaaad750af4e798a93e49fcdd67f978aaba13b47d96b852` |

Re-drafted 2026-12-19: the merge with dev moved the base under the packet, so
cells.patch was regenerated for these same three cells — the eighteen files dev
did not touch keep their 2026-12-18 hunks byte for byte; only the PROFILE-R2
receipt and the signing tool, the two files dev also changed, carry new hunks.
The owner's 2026-12-18 signature covered the prior bytes.

## After ACCEPT (engineering, not the owner)

`docs/evidence/owner-cells-packet-20261218/apply-after-owner-decision.sh`
never trusts the Status line. It first runs `scripts/owner-cells-accept.py gate`,
which refuses unless the commit that wrote `Status: ACCEPTED BY THE OWNER` here
changed only that line of this file and carries a valid SSH signature of the
owner key (the owner-signature check of `scripts/sign-adr007-amendment-4.py`),
and every file above still has its sha256. Only then does it apply
`cells.patch` (the three cells, the runtime tables, the register-generated
feature tables, the reconciliation, the PROFILE-R2 pin rebind and the
INV-AUTHZ-191 pin) and stops on the first failing check, restoring the tree it started from. If
the base has moved, the bytes above no longer match and nothing is applied:
engineering regenerates the packet for these same three cells and a new
receipt is drafted for the owner to sign.
