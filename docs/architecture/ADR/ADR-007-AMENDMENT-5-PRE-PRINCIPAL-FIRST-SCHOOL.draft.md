# ADR-007 Amendment 5: pre-principal operations for the first school (rows 4, 6 and 11)

Status: ACCEPTED BY THE OWNER 2026-12-13 CST — SIGNED. Enabling any of its operations
still needs everything under 'What is still required after signing'.

Draft status before the decision: DRAFT — NOT ACCEPTED, NOT SIGNED. Drafted 2026-12-11 by an agent under
a delegated decision (`docs/audit/DELEGATED_CATALOGUE_DECISIONS_20261211.md` on PR #872's branch,
delegated and NOT owner-signed). Only the owner can accept it, by the owner's
own signed commit. This draft grants no authority, adds no catalogue entry and
changes no manifest. ADR-007, TRUST-R4 and the three signed `PRE_PRINCIPAL` ids
(`auth.bff.web_session_login`, `auth.bff.web_session_refresh`,
`auth.bff.web_session_logout`) are unchanged until then.

Reconciled 2026-12-11 by the CTO (delegated engineering, not a signature) from
the PR #872 draft (sha256 `0795830bbdee656e7ac76ce704a9334b4fda1ea9511ea50677c816e004697380`),
after the owner signed Amendment 4 (commit `c543aecf4e`) and rejected
Amendment 3 (commit `07c68b3f13`). Changes: the rules this draft took from
Amendment 3 by reference are now stated here in full, because a rejected draft
cannot carry them; and its relation to Amendment 4's boot baseline and to
ADR-007 section 7 is stated explicitly.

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

The owner rejected ADR-007 Amendment 3, so nothing in this amendment rests on
it. Its MFA and system-mail rows are not part of this amendment and have no
authority; each would need its own amendment and owner signature.

`POST /api/v1/identity/invitations/accept` does not become `PRE_PRINCIPAL`:
row 11's acceptance is the setup-complete ceremony. Only the routes in the table
are named: the older `auth/recovery/complete` and `auth/setup/complete` routes in
`backend/src/auth-ceremonies/recovery.controller.ts` are not admitted.

**Mail is not admitted.** Delivery of recovery and setup links is not part of
this amendment. Until a separate amendment admits system mail,
`auth.bff.recovery_start` sends no mail and no setup link is mailed, so neither
ceremony can be enabled for real users; a signature approves no mail path.

**The recovery identifier selects only its own account.** The identifier sent to
`auth.bff.recovery_start` selects only the account whose own recovery link would
be issued; the mailbox selects no tenant, school, grant, profile or scope, and on
completion the account derives only from server state. Section 7's rule that no
caller-supplied account identifier selects anything is read this way for this one
id, as section 7 already reads it for sign-in.

## Abuse budgets, uniform answers and audit (stated here in full)

No number is invented as production policy. Each budget uses the existing
configuration names; their values are approved in the signed profile's reviewed
limits, and missing configuration refuses the request. Practice values are
test-only.

| Operations | Abuse budget | Uniform answer | Durable audit | Proof still required |
|---|---|---|---|---|
| `auth.bff.recovery_start` | Existing durable per-normalized-identifier, coarse per-address and global issuance limits; `SYSTEM_EMAIL_MAX_PASSWORD_RECOVERY_LINK` within its window at reservation | The same accepted status and body for existing, missing, disabled and withheld-mail accounts; no delivery detail and no account existence | Issuance, reserved effect, initiation and a redacted denial reason; no address, token or body | `production-mail-admission.spec.ts` and the existing recovery suites prove parts; the full combined admitted route proof is still required, and needs the mail amendment above |
| `auth.bff.recovery_complete`, `auth.bff.setup_complete` | Existing purpose-bound token guess, lifetime and claim ceilings; no reset on retry | The same invalid-link answer for expired, consumed and foreign tokens; no session is issued and a fresh sign-in is required | The exact token-bound claim and completion, and the credential and session fences | The existing completion suites, including same-intent replay and different-intent refusal, and the production catalogue fixture |
| `identity.principal.bind` | Not yet defined: row 4 has no implementation (item 2 below) | Not yet defined | Not yet defined | Its budget, uniform answer, audit and tests are stated and reviewed in the change that builds it, before its entry can be enabled |

## Relation to ADR-007 section 7 and to Amendment 4

- ADR-007 section 7 says no operation other than its three is `PRE_PRINCIPAL`
  "until an amendment of this ADR names its id". This amendment is that
  amendment for the four ids above and no other. Section 7's admission rules
  apply to each of them unchanged: an operation that accepts a caller-supplied
  scope identifier fails admission, answers are opaque, per-identifier and
  coarse per-address budgets apply, and there is no list or search.
- Section 7's sentence that "the three are portal-only" with `BFF_SESSION` as
  their only credential channel is not extended here. Each of the four declares
  its credential channel in its catalogue entry, and that declaration is
  reviewed before the entry can be enabled.
- Amendment 4, signed by the owner, is unchanged and stays true. Its section 8
  boot-installed baseline lists exactly the three sign-in, refresh and logout
  operations and never lists any of these four. Each of the four can be enabled
  only by a trusted, in-window `ENABLED` `PUBLICATION` manifest that is not the
  boot baseline, by the same manifest conditions Amendment 4 applies to tenant
  provisioning, applied to these ids by this amendment. That manifest replaces
  the baseline through Amendment 4's release-control operations and still lists
  the three section 7 ids. Amendment 4's statement that the baseline-only
  pre-principal boundary remains unchanged stays true.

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
4. An owner receipt superseding TRUST-R4 (which binds the three signed ids) for
   exactly these four ids.
5. A separate, owner-signed amendment admitting system mail for recovery and
   setup links, before either ceremony serves real users.

## What a signature attests

That the owner accepts these four ids, and only these, into ADR-007 section 7's
closed `PRE_PRINCIPAL` list, with the scope and pre-principal conditions and the
rules stated above; that Amendment 4's boot baseline stays exactly the three;
and that row 4 waits on its implementation and its own decision. A signature
approves no credential channel for any of the four, no mail path, and no budget,
answer, audit or test for `identity.principal.bind`; those need their own review,
and that id stays disabled until then.
