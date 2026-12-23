# b86 cloud: draft catalogue rows, tertiary (reading only, no code)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `dev`, NOT the base the rules file names. Deliver ONE new branch `docs/catalogue-rows-tertiary-20261223` holding ONLY
> `docs/evidence/catalogue-rows-tertiary-20261223.tsv`; that file is the report, commit no other. Push only that branch; open no pull request;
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

- (screens-university) `{"items": ["J071", "J072"], "module": "university (tertiary registration)", "token": "@Roles(ADMIN, VICE_CHANCELLOR, DEPUTY_VICE_CHANCELLOR, REGISTRAR); no capability port", "file_line": ["backend/src/university/tertiary-registration-submit.controller.ts:47", "backend/src/university/tertiary-registration.controller.ts:50", "backend/src/university/tertiary-registration-transition.controller.ts:51,83,114", "backend/src/university/tertiary-registration-seat.controller.ts:51,82", "backend/src/auth/roles.guard.ts:221"], "why": "RolesGuard reads user_roles only. The brief (THE BAR d) says those rows exist only for a self-signed-up founder and self sign-up is off on dev. OWNER-GRANT-001 provisional lists no registration create or change capability, so there is nothing to bind to the shared reader."}`
- (screens-university) `{"items": ["J071"], "module": "university (registration on behalf of a learner)", "token": "TERTIARY_DRAFT_DELEGATE", "file_line": ["backend/src/common/capabilities/tertiary-offering.capabilities.ts:20"], "why": "OWNER-GRANT-001 provisional marks it 'no holder: refused'. The learner's own path is excluded by LB-08 (controller comments)."}`
- (screens-university) `{"items": ["J071", "J072", "J073"], "module": "release catalogue (GET /me/capabilities)", "token": "no BP-* operation id for these routes", "file_line": ["backend/release-catalogue-unmapped.baseline:1463", "backend/release-catalogue-unmapped.baseline:2237", "backend/release-catalogue-unmapped.baseline:2839-2845"], "why": "GET /me/capabilities emits only release-profile operation ids, so no screen can meet THE BAR (c)."}`
- (screens-university) `{"items": ["J071", "J072", "J073"], "module": "access (shared capability reader, not on dev)", "token": "SCHOOL_CAPABILITIES", "file_line": ["origin/feature/shared-capability-grant-reader-20261223:backend/src/auth/role-grants/school-capability.catalogue.ts"], "why": "The catalogue ships empty and the issue route that would fill it was not found on dev."}`
- (bind-accommodation-reader) `{"module": "TertiaryAccommodationModule", "token": "TertiaryAccommodationGrants", "file": "backend/src/tertiary-accommodation/tertiary-accommodation.module.ts:36-39", "bound_to": "DenyAllTertiaryAccommodationGrants (tertiary-accommodation.grants.ts:18-22), which answers no school for everyone", "asks_for": ["tertiary.hostel.manage", "tertiary.hostel.view", "tertiary.hostel.allocate", "tertiary.hostel.residency"], "why_no_holder": "OWNER-GRANT-001-PROVISIONAL line 770 says these ids are not declared on dev: no holder until listed. This module asks for no other capability through this token, so there is no grantable capability to prove the adapter with."}`
- (bind-accommodation-reader) `{"module": "shared grant reader (read on its own branch, not merged)", "token": "SCHOOL_CAPABILITIES", "file": "backend/src/auth/role-grants/school-capability.catalogue.ts:7-9 at b096d322bf", "why_no_holder": "The closed catalogue is empty at that head, so the reader answers no for every id until ids are listed."}`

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
