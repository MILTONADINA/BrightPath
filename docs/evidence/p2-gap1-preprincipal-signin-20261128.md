# Production mode, gap 1: pre-principal sign-in (2026-11-28) — what the ADR decides, and where it stops

Evidence only. Written before any code, as the task requires. It changes no code, no ADR, no receipt, profile,
key or digest file, and approves nothing. RELEASE-AUTH-AC-012 is untouched.

Outcome: **STOPPED before code.** ADR-007 and the owner decisions decide what a pre-principal execution
identity is (section 2), but they do not decide the one value every such identity must carry for the gate to
select a profile (`publication_id`, Q1), and the practice material cannot hold the profile the ADR says serves
sign-in (Q4). Building an adapter would mean choosing those answers myself. Section 5 lists the exact
questions and the sentences that come closest.

Source finding: `docs/evidence/p2-production-mode-practice-run-20261127.md:161-165` (finding 5.1), confirmed
from code by `docs/evidence/p2-practice-stack-verification-20261128.md:43-44`.

## 1. The refusal today (code, not changed)

- `backend/src/release-authority/release-authority-execution-registry.helper.ts:37-38`: the installed adapter
  models only `BUSINESS_HTTP`; `:171-172` skips every other class and every scope `scopeKindOf` (`:41-51`)
  cannot map, so `PRE_PRINCIPAL` entries get no definition.
- `backend/src/release-authority/release-authority-execution-boundary.helper.ts:67-68`: no definition, refuse;
  `backend/src/release-authority/release-authority-gate.service.ts:102-106` turns that into
  `EXECUTION_IDENTITY_UNRESOLVED`.
- The four BFF entries: `backend/src/release-catalogue/release-catalogue.entries.ts:462-570`, all
  `operation_class: 'AUTHENTICATION_BFF'`, `scope_kind: 'PRE_PRINCIPAL'`, `requirement_id: 'BP-RELEASE-TCB-001'`,
  `gates: ['throttle-auth', 'bff-intake', 'manifest-admission']`, `boot_rule: 'PRE_PRINCIPAL_THROTTLED'`.

## 2. What the ADR and the owner decisions decide

ADR-007 (`docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md`):

- `:413-415` "Public marketing, leads, login/recovery, version policy, provider callbacks, reconciliation and
  bootstrap are **not** implicitly part of the TCB. Each has a normal catalogue entry and a least-privilege
  publication/authentication class."
- `:637-638` the selection context names "an explicit `PUBLICATION`, `TENANT(tenant_id)` or
  `SCHOOL(tenant_id, leaf_school_id)` scope".
- `:653-658` selection: the STAGED cohort manifest "only when the current durable cohort assignment exactly
  matches"; "otherwise select the one compatible cohort-free `ENABLED` manifest, which may only be the
  `PUBLICATION` baseline"; "deny when there is no match or more than one match at either tier."
- `:664-667` "Public/pre-auth traffic is served by that cohort-free `ENABLED` `PUBLICATION` baseline, never by
  a publication-host or publication-channel selector".
- `:670-675` baseline membership: "reads no tenant data, answers no enumeration question because its responses
  are opaque, is rate-limited, and carries its declared effect and idempotency contract"; refused set
  "username lookup, passkey flows, contact or lead capture and any `TENANT` or `SCHOOL` operation".
- `:697-699` "Stage one admits only `PUBLICATION` scope until stage two exists."
- `:718-721` "“Authentication class” is operation-specific: public, pre-authenticated, user, machine, …
  classes do not all require or trust the same kind of principal. All still receive the declared rate-limit,
  scope and abuse controls."
- `:723-732` "`PRE_PRINCIPAL` is a first-class authentication class inside `PUBLICATION` scope for exactly
  recovery request and complete, setup complete, invitation preview and accept, plus sign-in, refresh, revoke
  and version check (J-C11, D10-9). No caller-supplied tenant, school, grant or account identifier selects
  anything in it: the tenant or grant effect derives only from the server-held single-use token … An
  operation outside that closed list is not `PRE_PRINCIPAL`, and a `PRE_PRINCIPAL` operation that accepts a
  caller-supplied scope identifier fails admission."
- `:582-583` "A written owner receipt is required before every transition to `ENABLED` in any environment".

Owner decisions (`docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`):

- `:1108` (D10-9) "a cohort-free ENABLED publication baseline per environment before any cohort is STAGED … The
  baseline enables only the minimal sign-in and version-check set … (expected: the D3-SESSION BFF create,
  refresh and revoke, password sign-in, version check) … The cohort manifest also lists those operations
  (manifests are complete, never merged) and admission checks that the cohort set contains the baseline's
  PUBLICATION set. … Precondition for enabling it in production: every legacy account is disabled or
  restricted."
- `:1119` (J-C11) the same closed list, "admitted in the cohort-free baseline".

So, for an operation that runs before a principal exists, the ADR decides:

| Fact | Decided? | Sentence |
| --- | --- | --- |
| Scope kind of the identity is `PUBLICATION` | yes | `:723` |
| No principal, no leaf school, no tenant/school/grant/account from the caller | yes | `:726-728`, `:731-732` |
| A tenant, where one exists, is a handler effect from the server-held token, not a fence scope (the `PUBLICATION` scope shape is `{kind, publication_id}` only, `backend/src/release-authority/release-authority.types.ts:113`) | yes | `:727-728` |
| Served by the one cohort-free `ENABLED` `PUBLICATION` baseline (tier 2), never by a cohort/SCHOOL manifest selected without a cohort | yes | `:653-658`, `:664-667` |
| The fence binds build/target/operation id (unchanged boot, catalogue and generation checks in `release-authority-decision.helper.ts:54-60,103-104`) | yes | `:629-636`, `:685-695` |
| Rate-limit and abuse controls still apply | yes | `:720-721`, `:729-730` |
| Closed operation list: sign-in, refresh, revoke, version check, recovery request/complete, setup complete, invitation preview/accept | yes | `:723-725` |
| The value of `publication_id` and its server-held source | **no** | Q1 |
| Whether `GET /auth/web-session/status` is in the closed list | **no** | Q2 |
| Whether "revoke" means `POST /auth/web-session/logout` | **no** | Q2 |
| Which credential-channel check applies to a pre-principal operation | **no** | Q3 |

## 3. Feature-spec rows naming the operations

`docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md`:

| Row | Id | Text | Catalogue entry today |
| --- | --- | --- | --- |
| 4 | `BP-PRINCIPAL-BIND-001` (`:90`) | Bind a verified provider subject to one principal | none typed |
| 5 | `BP-IDENTITY-PASSWORD-001` (`:91`) | Password sign-in through the BFF | `auth.bff.web_session_login` under `BP-RELEASE-TCB-001` |
| 6 | `BP-IDENTITY-RECOVERY-001` (`:92`) | Identity-opaque recovery and initial password setup | none typed |
| 7 | `BP-SESSION-CREATE-001` (`:93`) | BFF session after an enabled ceremony | same login binding |
| 8 | `BP-SESSION-REFRESH-001` (`:94`) | Single-owner session refresh | `auth.bff.web_session_refresh` |
| 9 | `BP-SESSION-REVOKE-001` (`:95`) | Revoke one or all sessions | logout entry only (`/auth/web-session/sessions/:ref/revoke` has none, practice run `:199-200`) |
| 11 | `BP-INVITATION-ACCEPT-001` (`:97`) | Invited staff member accepts | none typed |
| 52 | `BP-IDENTITY-MFA-001` (`:138`) | TOTP MFA at first sign-in | none typed; J-C11 (`:654`) places MFA after session creation, so not `PRE_PRINCIPAL` |
| 53 | `BP-SESSION-ELEVATE-001` (`:139`) | Fresh step-up ceremony | none typed; self-session, not `PRE_PRINCIPAL` (`backend/src/common/capabilities/web-ceremonies.capabilities.ts:33`) |

A binding may carry one entry only (`DUPLICATE_RELEASE_BINDING`, practice run `:197-198`), so rows 5, 7 and 8
already ride on the `BP-RELEASE-TCB-001` entries. Rows 52 and 53 are post-principal (`SELF_SESSION`) and
would resolve a normal USER identity once they have typed entries; they are not part of this gap.

## 4. The smallest change the decided text supports (not built, see section 5)

1. In `buildExecutionRegistry`, declare a binding through a second, separate resolver only when the catalogue
   entry computed from the build has `operation_class === 'AUTHENTICATION_BFF'` and
   `scope_kind === 'PRE_PRINCIPAL'` and its binding is in a closed, literal list taken from `:723-725`
   (today: login; refresh). Definition: `kind: 'HTTP'`, `scope_kind: 'PUBLICATION'`, a distinct
   `authentication` value for the pre-authenticated class (`:718`), dependencies translated as today.
2. Its resolver reads nothing from the request: it returns
   `{ scope: { kind: 'PUBLICATION', publication_id: <Q1> }, surface_channel: <the installed PORTAL pair>, … }`.
3. `decideAdmission` already gives a `PUBLICATION` identity no cohort (`release-authority-decision.helper.ts:93-101`,
   `cohortFor` returns `RESOLVED/null`), so `selectProfile` can only pick a cohort-free `ENABLED` manifest
   (`profile-selector.helper.ts:88-95`) whose scope canonically equals the identity's
   (`release-authority-execution-boundary.helper.ts:157-161`). A SCHOOL STAGED profile can never serve it.
4. Business operations keep the existing USER resolver unchanged, so they still refuse without a principal;
   an `AUTHENTICATION_BFF` binding the profile does not enable still refuses `NOT_ENABLED`
   (`release-authority-decision.helper.ts:114-115`).

Every step except the `publication_id` value and the channel rule is fixed by section 2. Those two are not.

## 5. Points the ADR and the specs do not decide (STOP)

**Q1 — What is `publication_id`, and from which server-held input does the fence read it?**
The gate selects only a profile whose `scope` is canonically equal to the identity's scope
(`release-authority-execution-boundary.helper.ts:157-161`; profile admission requires the same,
`profile-evidence-admission.helper.ts:166-167`). The ADR text never contains `publication_id` (the string
occurs nowhere in ADR-007), and neither the boot policy schema
(`deploy/selfhost/practice/gen-practice-release-root.mjs:225-248` shows its closed field set) nor the
deployment target (`{kind, instance_id, environment}`) carries one. Closest sentences: ADR `:637` "an explicit
`PUBLICATION` … scope"; `:550-552` "the exact environment and tagged profile scope selector; no
publication-host or publication-channel selector field exists … and no caller-supplied value may select it";
D10-9 `:1108` "a cohort-free ENABLED publication baseline per environment". "Per environment" suggests one
baseline per deployment target, but not which identifier the identity names, nor whether matching may be by
kind alone. Any value I pick (the target key, the environment id, a constant) is a design of my own.

**Q2 — Are `GET /auth/web-session/status` and `POST /auth/web-session/logout` in the closed list?**
The catalogue classes both `PRE_PRINCIPAL` (`release-catalogue.entries.ts:499`, `:552`). ADR `:723-725` names
"sign-in, refresh, revoke and version check" and `:730-731` says "An operation outside that closed list is not
`PRE_PRINCIPAL`". Status is not named. D10-9 `:1108` names "the D3-SESSION BFF create, refresh and revoke" as
*expected*; whether logout is that revoke (row 9 also has `/sessions/:ref/revoke`) is not stated. Status is
needed by the portal after sign-in; logout by every user.

**Q3 — Which credential-channel term applies to a pre-principal operation?**
ADR `:554-556`: each enabled operation names a `credential_channel` set "derived only after authentication";
`:571-572` admission refuses "an operation naming no credential channel"; AC-006 `:952-957` requires
"public/pre-auth … paths enforce their declared class and the per-operation `credential_channel`". A login
request has no authentication, so `deriveCredentialChannel` returns `null`
(`backend/src/auth/web-credentials/credential-channel.ts:17-22`), while refresh/logout present a BFF cookie.
The ADR does not say whether the pre-principal class checks the channel from the BFF intake, skips it, or
derives it from the binding.

**Q4 — The practice material cannot carry the profile that serves sign-in.**
The generator emits one SCHOOL-scoped STAGED cohort profile that also lists the four BFF ids
(`gen-practice-release-root.mjs:29-37`, `:309-312`) and no `PUBLICATION` baseline. Under `:653-667` that
profile cannot serve a pre-principal request, so the task's proof 4 ("sign in through the real BFF path in
production mode on practice material") cannot pass on today's practice material even with a correct adapter:
selection answers `NO_MATCH`. Adding a baseline needs (a) the Q1 value, (b) a generator change in
`deploy/selfhost/practice/` (outside this job's lanes, `backend/**` and `docs/**`), and (c) a practice stand-in
for the `STAGED → ENABLED` owner receipt (`:582-583`; D10-9 `:1108` "The baseline passes STAGED … and then
ENABLED"), which the existing stand-in (OPEN-8) does not cover.

**Finding (not a question, recorded for the owner):** D10-9 `:1108` requires the cohort manifest to list the
baseline's PUBLICATION operations, but production admission refuses any enabled operation whose scope kind
differs from the profile's (`profile-evidence-admission.helper.ts:173-175`, `OPERATION_SCOPE_MISMATCH`). A
signed SCHOOL cohort manifest that lists login therefore cannot be admitted by the engine; the practice run
wrote it by SQL stand-in. Which side yields is an ADR/owner point, not decided here.

## 6. Task items 3 and 4

- Throttling (item 3): no code changed, so nothing about throttling changed. The login handler skips the
  generic IP throttler and is bounded by durable budgets instead (`backend/src/auth/bff-web-session.controller.ts:71-81`:
  "The durable budgets below own identifier, address (60/60 s) and global", `@UseGuards(PasswordLoginBudgetGuard)`,
  `@AbuseBudget(AUTH_LOGIN_BUDGET)`); every web ceremony keeps `@Throttle(CEREMONY_THROTTLE)`.
  No production-mode proof was added because no production-mode path was added.
- Sign-in then business read (item 4): blocked by Q1 and Q4.

## 7. Changed functions

None. This job changed only this file.

## 8. What would unblock it

An owner/ADR answer to Q1 (and Q2, Q3), plus a practice-generator change (another lane) that emits a signed
`PUBLICATION` baseline and its labelled ENABLED stand-in. With those, section 4 is a bounded change to
`release-authority-execution-registry.helper.ts` (new resolver in its own `-helper.ts`) and the boundary's
`authentication` check, with the proofs the task lists.
