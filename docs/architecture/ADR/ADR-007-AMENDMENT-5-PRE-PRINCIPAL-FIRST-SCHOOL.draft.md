# ADR-007 Amendment 5: pre-principal operations for the first school (rows 4, 6 and 11)

Status: DRAFT — NOT ACCEPTED, NOT SIGNED. Drafted 2026-12-11 by an agent under
a delegated decision (`docs/audit/DELEGATED_CATALOGUE_DECISIONS_20261211.md`,
delegated and NOT owner-signed). Only the owner can accept it, by the owner's
own signed commit. This draft grants no authority, adds no catalogue entry and
changes no manifest. ADR-007, TRUST-R4 and the three signed `PRE_PRINCIPAL` ids
(`auth.bff.web_session_login`, `auth.bff.web_session_refresh`,
`auth.bff.web_session_logout`) are unchanged until then.

## Decision proposed for the owner

FIRST_SCHOOL_PORTAL_V1 rows 4 (`BP-PRINCIPAL-BIND-001`), 6
(`BP-IDENTITY-RECOVERY-001`) and 11 (`BP-INVITATION-ACCEPT-001`) are in the
first release. Each needs an operation that runs before a BrightPath principal
exists. ADR-007 section 7 admits no such operation beyond the three above
"until an amendment of this ADR names its id". This amendment names exactly the
four operations below and no other. A route prefix, decorator, environment
flag, operation class or test fixture never makes any other operation
`PRE_PRINCIPAL`.

| Row | Catalogue id | Exact execution binding | Scope | Before a principal exists |
|---|---|---|---|---|
| 6 | `auth.bff.recovery_start` | `backend:POST /api/v1/auth/web-session/recovery/start` | PUBLICATION | A same-origin anonymous browser asks for its own recovery link; the answer is the same for existing, missing and disabled accounts |
| 6 | `auth.bff.recovery_complete` | `backend:POST /api/v1/auth/web-session/recovery/complete` | PUBLICATION | The holder of one exact, origin-bound, unexpired, single-use recovery token sets a new password; no session is issued |
| 11 | `auth.bff.setup_complete` | `backend:POST /api/v1/auth/web-session/setup/complete` | PUBLICATION | The holder of one invitation setup token completes the account; the invitation, never the caller, supplies tenant, school and grant |
| 4 | `identity.principal.bind` | `backend:POST /api/v1/identity/principal-bindings` | PUBLICATION | A verified provider subject with no principal binds itself to exactly one principal; the subject comes only from the verified session |

The first three ids and their bindings are the ones ADR-007 Amendment 3
(`ADR-007-AMENDMENT-3-PRE-PRINCIPAL-CEREMONIES.draft.md`) already proposes,
with its abuse budgets, uniform answers and audit rules. This amendment adopts
those rules for these three ids and does not repeat them. It does not adopt
Amendment 3's MFA or system-mail rows; those stay with Amendment 3.

`POST /api/v1/identity/invitations/accept` does not become `PRE_PRINCIPAL`:
row 11's acceptance is the setup-complete ceremony, as Amendment 3 states.

## What is still required after signing

Signing this amendment activates nothing. Each of these is still required, and
each is checked by an existing gate:

1. Catalogue entries for the four ids, each `authentication_class:
   'PRE_PRINCIPAL'`, `scope_kind: 'PUBLICATION'`, with its throttle, audit and
   recovery metadata, and the four ids added to
   `backend/src/common/release-pre-principal-ids.ts`. That file is measured as
   part of the `MANIFEST_VERIFIER` TCB component, so the verifier digest
   changes and must be re-pinned in the same reviewed change.
2. **Row 4 has no implementation.** `POST /api/v1/identity/principal-bindings`
   (`backend/src/identity/identity-account.controller.ts:61`) always answers
   `RELEASE.OPERATION.DISABLED` and returns no success body while
   `DECISION::BP-PRINCIPAL-BIND-001` is open. The bind itself, with
   single-principal and replay tests, must be built before its entry can be
   honest. Signing this amendment does not close that decision.
3. Signed release-profile rows (PROFILE-R2 is unsigned) and new artifact and
   manifest signatures bound to the built catalogue.

## What a signature attests

That the owner accepts these four ids, and only these, into ADR-007 section 7's
closed `PRE_PRINCIPAL` list, with the scope and pre-principal conditions in the
table, and accepts that row 4 waits on its implementation and its own decision.
