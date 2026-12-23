# b86 cloud: draft catalogue rows, security (reading only, no code)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `dev`, NOT the base the rules file names. Deliver ONE new branch `docs/catalogue-rows-security-20261223` holding ONLY
> `docs/evidence/catalogue-rows-security-20261223.tsv`; that file is the report, commit no other. Push only that branch; open no pull request;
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

- (screens-storage) `{"item": "J069", "binding": "@Roles(...ADMINS) on GET /security/login-attempts/:userId", "where": "backend/src/security/security-login-attempts.controller.ts:57", "gap": "Role labels only (admin, principal, owner). No grant can admit a holder, and OWNER-GRANT-001 provisional lists no login-attempts capability. DELETE on the same path is gated the same way at backend/src/security/security-write.controller.ts:127."}`
- (screens-storage) `{"item": "J069", "binding": "server writer of login_attempts on the portal sign-in", "where": "backend/src/auth/bff-web-session.controller.ts:95", "gap": "No file of the BFF sign-in calls recordLoginAttempt. The only callers are POST /auth/session/login (backend/src/auth/auth-session.controller.ts:80), which the portal wrapper apps/portal/src/contexts/auth-login-recording.ts:12 reaches but which itself has no caller, and the internal auth hook, which feature 05 O-05-3 leaves out of release 1. Read from source; not proven by a run."}`
- (bind-security-lifecycle) `{"module": "SecurityOpsModule", "token": "SECURITY_LIFECYCLE_AUTHORITY", "where": "backend/src/security-ops/security-ops.module.ts:83", "why": ["No holder: SCHOOL_CAPABILITIES is empty on the reader branch (backend/src/auth/role-grants/school-capability.catalogue.ts:7), so holdsCapability answers false for every id. OWNER-GRANT-001 provisional section 4: capability ids not declared, no holder until listed.", "Shape: holdsCapability (reader branch, backend/src/auth/role-grants/school-capability-holding.helper.ts:79) returns a boolean. FR-016 and the port need appointedBy, authorityReference (stored on the safety decision row) and a finite window. An adapter must not invent these.", "Request context: the reader needs its caller to refuse impersonation and pass the session's second factor (same file, line 86). SecurityActor carries neither."]}`
- (bind-security-lifecycle) `{"module": "SecurityOpsModule", "token": "SECURITY_CAPABILITY_GRANTS", "where": "backend/src/security-ops/security-ops.module.ts:57 (comment; no provider)", "why": ["J132 and the work orders J133 depends on are gated on facility.workorder.manage. Outside this brief's token; blocks bar (d)."]}`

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
