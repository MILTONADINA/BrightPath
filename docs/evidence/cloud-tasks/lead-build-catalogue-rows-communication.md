# b86 cloud: draft catalogue rows, communication (reading only, no code)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `dev`, NOT the base the rules file names. Deliver ONE new branch `docs/catalogue-rows-communication-20261223` holding ONLY
> `docs/evidence/catalogue-rows-communication-20261223.tsv`; that file is the report, commit no other. Push only that branch; open no pull request;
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

- (screens-communication) `{"module": "NotificationModule", "token": "COMM_CAPABILITY_GRANTS", "at": "backend/src/notifications/notification.module.ts:53", "needs": "a holder for communication.broadcast.send (none is named) and then a real source"}`
- (screens-communication) `{"module": "CommunicationModule", "token": "COMM_CAPABILITY_GRANTS", "at": "backend/src/communication/communication.module.ts:144", "needs": "the shared reader plus catalogue rows and the issue route for grantable ids; an own-right binding for block, report and preference.set"}`
- (screens-communication) `{"module": "SmsModule", "token": "COMM_CAPABILITY_GRANTS", "at": "backend/src/communication/sms/sms.module.ts:45", "needs": "the same source"}`
- (screens-communication) `{"module": "MessagesModule", "token": "COMM_CAPABILITY_GRANTS", "at": "backend/src/messages/messages.module.ts:59", "needs": "the same source"}`
- (screens-communication) `{"module": "HodModule", "token": "COMM_CAPABILITY_GRANTS", "at": "backend/src/hod/hod.module.ts:33", "needs": "the same source"}`
- (screens-communication) `{"module": "portal", "token": "fetchCommCapabilities", "at": "apps/portal/src/lib/api/comm-safety.ts:121", "needs": "the projection GET /communication/capabilities (origin/feature/j063-comm-capability-projection-20261222 at 65c83bb07c, not on dev) read through the generated client. The held brief lead-build-bind-comm-capability-portal.md owns this and the source binding."}`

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
