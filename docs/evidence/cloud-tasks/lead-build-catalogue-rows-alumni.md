# b86 cloud: draft catalogue rows, alumni (reading only, no code)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `dev`, NOT the base the rules file names. Deliver ONE new branch `docs/catalogue-rows-alumni-20261223` holding ONLY
> `docs/evidence/catalogue-rows-alumni-20261223.tsv`; that file is the report, commit no other. Push only that branch; open no pull request;
> merge nothing. Run no test. Edit no code, spec, catalogue, profile or register:
> `backend/src/auth/role-grants/school-capability.catalogue.ts` has ONE owner and no session edits it. Call no MCP tool.

## Why

The closed catalogue of school capabilities (ids, holders, MFA, pairs) and the issue route that writes grants for them are being
finished on the Mac. You draft the catalogue ADDENDUM rows for the bindings below, by reading.

## Read first

- The accepted reader: `origin/feature/shared-capability-grant-reader-20261223` at `1f8c47a031`
  (`backend/src/auth/role-grants/school-capability.catalogue.ts`, `school-capability-holding.helper.ts`).
- The first-school role catalogue: `backend/src/auth/role-grants/first-school-role.catalogue.ts`.
- The PROVISIONAL grant table:
  `git show origin/docs/owner-grant-001-provisional-20261223:docs/product/owner-decisions/OWNER-GRANT-001-PROVISIONAL-20261223.md`.
- The feature specs under `features/`.

## Your bindings (as the builders reported them; each builder's full report is on `origin/feature/<piece>-20261222` under `docs/evidence/`)

- (routes-alumni) `{"items": ["J173", "J176"], "module": "AlumniModule", "token": "ALUMNI_POLICY_PORTS.admitted", "at": "c1:backend/src/alumni/governed-policies/governed-policy.ports.ts:37, spread by governed-policy-approver.binding.ts:25, provided at c1:backend/src/alumni/alumni.module.ts:231", "effect": "Always false. Asked by quiet-hours.service.ts:28 and 58 and feedback-grants.service.ts:23."}`
- (routes-alumni) `{"items": ["J173"], "module": "AlumniModule", "token": "ALUMNI_POLICY_PORTS.canPreparePolicy('alumni.quiet_hours')", "at": "c1:backend/src/alumni/governed-policies/governed-policy.ports.ts:38, asked by quiet-hours.service.ts:29", "effect": "Nobody can draft a policy, so nothing can be published. OWNER-GRANT-001 (provisional) has no quiet-hours preparer capability."}`
- (routes-alumni) `{"items": ["J173"], "module": "AlumniModule", "token": "ALUMNI_POLICY_PORTS.actingOrganizationId", "at": "c1:backend/src/alumni/governed-policies/governed-policy.ports.ts:40, asked by governed-policy-http.helper.ts:28", "effect": "Always null, so a route built the c1 way answers ALUMNI_POLICY_SCHOOL_NOT_GRANTED for every caller."}`
- (routes-alumni) `{"items": ["J173"], "module": "AlumniModule", "token": "ALUMNI_DISPATCH_POLICY_PORTS", "at": "c1:backend/src/alumni/alumni.module.ts:239-240 (useValue: REFUSED_ALUMNI_POLICY_PORTS)", "effect": "REFUSES EVERYONE: the dispatch worker cannot read a published quiet-hours version through it. The token is not on the base."}`
- (routes-alumni) `{"items": ["J176"], "module": "AlumniModule", "token": "ALUMNI_OEC_GRANT_RESOLVER", "at": "base:backend/src/alumni/alumni-oec.providers.ts:22 (DENY_ALL_ALUMNI_OEC_GRANTS)", "effect": "The participant is the graduate bound by alumni_identity_bindings, written only on invitation acceptance (alumni-onboarding-binding.helper.ts:121). The one invitation writer (alumni-onboarding-invitation.helper.ts:238) first requires 'alumni.invite' (line 162), which this resolver never gives. No product route can store a participant."}`
- (routes-alumni) `{"items": ["J176"], "module": "AlumniModule", "token": "ALUMNI_OEC_FLAG_READER", "at": "base:backend/src/alumni/alumni-oec.providers.ts:25 (UNSIGNED_PROFILE_ALUMNI_OEC_FLAGS)", "effect": "Every onboarding and event flag is off (release admission; not changed)."}`

## Already requested (CTO; check it so nobody drafts the same thing twice)

A binding whose request below already NAMES the capability ids (items 2 to 6) is not drafted again: give one line for it, class `-`, note
`already requested, item N`. Items 1 and 7 to 9 name a gap with no ids: draft those. Item 8 (the institution acts) is classed by
another agent: leave it out.

> Rule (supervisor 08:19 CST): the spec names a holder: bind that; spec silent and the act is inside one school: a PROVISIONAL named
> capability (spec row first); tenant-wide, cross-school or platform: stays refused.
> 
> 1. The 18 "kind 2" rows of notes/class-c-ruling-1223.tsv, and its listed disagreements with the grant table.
> 2. TIMETABLE: timetable.view, draft, publish, withdraw, exception.record, utilization.read, policy.configure (J086; the student
>    projection may be an own right of the learner or guardian: check the spec).
> 3. Two drafting acts (platform operations piece): draft an evidence hold on a file or message; draft a national exam result record
>    (each paired against its approver family: evidence_hold, national_exam_result).
> 4. TVET requests (J161, J085), ruled: tvet.assessor_qualification.request (FR-022), tvet.placement_record.request (FR-018); MFA NONE; no pair.
> 5. finance.governance.* (J175, J196): no id in PRINCIPAL_OPERATION_METADATA (principal-capabilities.capabilities.ts:114).
> 6. PRIVACY (feature 24), found by the locale binder; all refused today, no role holder:
>    - open a rights case (no capability id): the subject, an authorized guardian or the school privacy contact (24:38, :172): mostly an own right.
>    - privacy.case.read: school privacy contact or platform operator (24:143, :174).
>    - privacy.erasure.approve: school privacy contact AND platform operator, distinct from the executor (24:48, :173).
>    - privacy.erasure.execute: same (24:49, :173).
>    The spec names a holder (the school privacy contact): how is a privacy contact named? If by a named appointment, it is an approver
>    family, not a capability.
> 7. LMS: the quiz DRAFT capability (the LMS binder is checking whether the table names one); forum moderation (LMS_FORUM_GRANTS is a
>    role map with empty lists: who moderates a forum?).
> 8. Institution acts (roadmap item 44): 77 routes with no stored grant naming their acts; a classification is being written to
>    notes/item44-institution-acts-1223.tsv.
> 9. Accommodation and security lifecycle (cloud binders stopped: their capability ids are not in the table).
> The cloud is drafting rows per module group on branches docs/catalogue-rows-<group>-20261223 (TSV under docs/evidence/): merge from those.

## The file

Tab separated, a header line, then one row per binding (split a row that asks several capabilities). Columns:
`binding` (module and port token), `port_at` (file:line), `asks` (one school / which school / no school), `capability_asked_today`,
`spec_sentence` (the feature-spec sentence that says who may do the act, or `spec silent`), `spec_at` (file:line), `class`, `bind_to_bp_id`,
`bind_to_role`, `proposed_id`, `mfa` (REQUIRED or NONE), `prepare_approve_pair`, `port_change_first`, `items`, `note`.

Classes, by the supervisor's rule:
1. The spec or the first-school role catalogue ALREADY NAMES A HOLDER: bind to that existing role capability (no new id); give the BP id
   and the role, with the catalogue line in `note`.
2. The spec is silent and the act is INSIDE ONE SCHOOL: a PROVISIONAL named capability: proposed id, MFA (REQUIRED where the act moves
   money, changes access or publishes), and its prepare and approve pair if any.
3. Tenant-wide, cross-school or platform: it stays refused; say why in `note`.

Where the port takes no school, say in `port_change_first` what it must take before anything may be bound. A row that is not a
capability question (a missing route, an unsigned release profile, an unmounted module) gets class `-` and one line in `note`.
Never guess a holder: if you cannot find the sentence, write `spec silent`. Your final message: one line with the counts per class.
