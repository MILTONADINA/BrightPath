# b86 cloud: draft catalogue rows, counseling (reading only, no code)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `dev`, NOT the base the rules file names. Deliver ONE new branch `docs/catalogue-rows-counseling-20261223` holding ONLY
> `docs/evidence/catalogue-rows-counseling-20261223.tsv`; that file is the report, commit no other. Push only that branch; open no pull request;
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

- (bind-counseling-reader) `{"n": 1, "module": "CounselingModule and CounselingAuthorityModule", "token": "CounselingCapabilityService", "where": "backend/src/counseling/counseling.module.ts:79 and backend/src/counseling/counseling-authority.module.ts:16; source backend/src/counseling/counseling-capability.service.ts:37-54", "missing": "A grant source. It refuses every caller."}`
- (bind-counseling-reader) `{"n": 2, "where": "docs/product/owner-decisions/OWNER-GRANT-001-PROVISIONAL-20261223.md on docs/owner-grant-001-provisional-20261223 (98830278)", "missing": "Any counseling.* row. All 21 ids in backend/src/common/capabilities/counseling.capabilities.ts:7-29 have no grantable holder, MFA condition or duty pair."}`
- (bind-counseling-reader) `{"n": 3, "where": "backend/src/auth/role-grants/ and backend/src/approver-grants/approver-nominations.controller.ts:37", "missing": "The table's issue route /access/schools/{school}/capabilities. Only /access/schools/:organizationId/approvers exists."}`
- (bind-counseling-reader) `{"n": 4, "where": "backend/src/auth/principal-capabilities.helper.ts:237-244 and backend/src/common/capabilities/principal-capabilities.capabilities.ts:114-117", "missing": "The generic POST /access/grants refuses every counseling.* operation as ACCESS.OPERATION_UNKNOWN: the operation metadata map holds only the access.* operations of that file."}`
- (bind-counseling-reader) `{"n": 5, "where": "backend/src/auth/role-grants/school-capability-holding.helper.ts; callers backend/src/counseling/counseling-capability.guard.ts:45 and backend/src/counseling/counseling-disclosure-received.helper.ts:37", "missing": "A reader form answering 'in which schools does P hold C'. The reader answers for one school only; these callers use organizationsWith."}`
- (bind-counseling-reader) `{"n": 6, "where": "backend/src/counseling/counseling-capability.service.ts:38-53", "missing": "Second-factor and impersonation inputs. The reader needs the caller to refuse impersonation and to pass secondFactorVerified from the session; has() and organizationsWith() take neither."}`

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
