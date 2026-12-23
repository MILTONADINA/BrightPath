# OWNER-GRANT-001 (provisional) — named school capability grants

PROVISIONAL: decided for dev by the CTO session, supervisor ruling 2026-12-23; the owner confirms before main

| Field | Value |
| --- | --- |
| Extends | `OWNER-GRANT-001.md` (Option A, five roles, decided 2026-11-17) |
| Ledger row | BM-033 (blocks main until the owner confirms) |
| Applies to | dev only |

## 1. Mechanism (accepted for dev)

1. The five roles and their operation lists are unchanged. No new role.
2. A module capability is a **named school grant** on the existing
   `access_grants` store: role NULL, `operations = [capability id]`, scope
   `SCHOOL`, not delegable.
3. The capabilities are a **closed catalogue in code** (the table below):
   capability id, spec line, MFA condition, duty pairs. Unlisted is refused. No
   wildcard, no role label, no rank.
4. **Issuer:** a live administrator of that leaf school, stepped up, not
   impersonating, never to themselves, with a finite window and a reason.
   Withdrawal is append-only. The tenant owner and the platform operator issue
   none.
5. **Route:** `/access/schools/{school}/capabilities`, built on the
   approver-naming helpers (school lock, duty lock, exit fencing; feature 30
   FR-020 to FR-038), not as approver families (FR-029).
6. **Two people:** the pairs in the "Not with" column are never held by one
   person at one school (refused at issue), and a service refuses approving a
   record its own actor made.
7. **Reader:** one shared reader: operations has the capability, tenant and
   leaf school, window, status, revocations, live holder, active leaf, the
   grant's MFA condition; impersonation refused; no cache.

Why not role lists: growing `ROLE_CAPABILITIES` would give every administrator,
teacher or finance holder new powers on the day the list changes, with no
record of who decided for which person. Why not the generic
`POST /access/grants`: it needs a delegable `access.grant.issue` grant that no
writer issues, so it refuses everyone; seeding delegation is a larger change.

Departures: from `OWNER-GRANT-001.md`, administrators also grant named
capabilities beside the teacher and finance roles. `RBAC.md` says the module
grant sources stay empty until this decision. ADR-006 is kept (leaf school
only, no tenant-wide named grant).

**Never:** a label conferring anything; a role conferring every capability; a
grant outside its school; a wildcard; a self-grant.

## Rulings of 2026-12-23 on the route (L1 to L10)

The window is at most 366 days and never past the issuer's appointment end.
One step-up (password and code) serves one school; a Bearer caller is refused.
Publishing and access-changing acts need the second factor. Ids that may reach
past one school are refused until ruled one by one. Named grants end at exit,
`payroll.recovery` included: feature 29 FR-018 says restricted recovery
persists despite exit, an open conflict for the owner. Only a role grant is
tenant membership. Addendum ids whose act no line on dev states, kept because
they were ordered by name: duty rule, certificate, milestone and subject
assignment drafting; evidence hold and national exam result drafting; the two
TVET requests.

## 2. What the owner confirms before main (BM-033)

1. A school with one administrator cannot give that administrator any
   capability.
2. An administrator is the only issuer: no tenant-wide issue and none by the
   tenant owner.
3. No new role is created.

## 3. How to read the table

- "named grant": an administrator of the school may grant it to a person of the
  school. The spec sentence names the actor; it does not itself name the issuer.
- "no holder: refused": the specs name no holder, so nothing can grant it
  (deny by default). Reads are refused too where only the write has an actor.
- "MFA REQUIRED" means the act needs a second factor. A reader that cannot see
  the session's factor must refuse such a grant.
- Pairs are the CTO session's reading of "different person" sentences and of
  money, approval and safety acts; the owner confirms them with BM-033.

## The catalogue

### payroll (PAYROLL_GRANT_SOURCE)

| Capability | Spec sentence (feature:line) | Proposal | MFA | Not with |
| --- | --- | --- | --- | --- |
| `payroll.prepare` | 29:198 "/ Freeze run cohort / POST /payroll/runs / payroll.prepare + tenant + employer school / 201 run + snapshot digest; 409 stale source; 422 ..." | named grant | REQUIRED | `payroll.approve`, `payroll.payment.initiate` |
| `payroll.approve` | 29:201 "/ Approve / POST /payroll/runs/:id/approvals / payroll.approve, principal != preparer / 200 approval binding hashes; 403/409 self-approva..." | named grant | REQUIRED | `payroll.prepare` |
| `payroll.export` | 29:202 "/ Issue payslips / POST /payroll/runs/:id/payslips / payroll.export / per-employee documents /" | named grant | REQUIRED | - |
| `payroll.payment.initiate` | 29:205 "/ Initiate payment / POST /payroll/runs/:id/payment-instructions / payroll.payment.initiate + admitted provider op / 202 intent; indeterm..." | named grant | REQUIRED | `payroll.prepare` |
| `payroll.reconcile` | 29:208 "/ Reconcile / POST /payroll/payment-reconciliations / payroll.reconcile (restricted, survives exit) / settled/returned/indeterminate /" | named grant | REQUIRED | - |
| `payroll.recovery` | 29:167 "/ Roles and capabilities / Proposed capability names (the final operation ids and capability vocabulary come from the backend catalogue, ..." | named grant | REQUIRED | - |
| `payroll.aggregate.read` | the specs name no holder | no holder: refused | - | - |
| `payroll.payslip.read-own` | 29:45 "As a employee, payroll preparer and auditor I want my payslip to show only my own approved figures, and exports to be content-addressed f..." | no grant: own right (subject, participant or relationship check) | - | - |

### work-and-leave (WORK_LEAVE_GRANTS)

| Capability | Spec sentence (feature:line) | Proposal | MFA | Not with |
| --- | --- | --- | --- | --- |
| `employment.relationship.record` | 43:18 "As a school administrator changing a staff member's terms I want to schedule, location, compensation and benefits changes to create a new..." | named grant | REQUIRED | - |
| `employment.terms.change` | 43:204 "/ POST / /staff/{id}/employment-terms / New effective term version (CAS expected_version) / Idempotency-Key + intent_id / tenant + leaf +..." | named grant | REQUIRED | - |
| `employment.terms.notice` | 43:205 "/ POST / /staff/{id}/employment-terms/{v}/notice-acknowledgements / Bind employee notice/acceptance to the exact version / intent_id / th..." | named grant | REQUIRED | - |
| `employment.terms.read` | the specs name no holder | no holder: refused | - | - |
| `employment.schedule.publish` | 43:206 "/ POST / /staff/schedules and /staff/schedules/{id}/publish / Draft and publish schedule version / intent_id / employment.schedule.publish /" | named grant | REQUIRED | - |
| `employment.clock.manual` | 43:207 "/ POST / /staff/time-observations/manual / Manual entry with source and uncertainty / intent_id / employment.clock.manual /" | named grant | NONE | - |
| `employment.clock.qr` | 43:208 "/ POST / /staff/time-observations/qr and /card / QR / card event (only if capability granted) / intent_id; replay protection / employment..." | no grant: own right (subject, participant or relationship check) | - | - |
| `employment.clock.card` | 43:208 "/ POST / /staff/time-observations/qr and /card / QR / card event (only if capability granted) / intent_id; replay protection / employment..." | no grant: own right (subject, participant or relationship check) | - | - |
| `employment.clock.location` | 43:209 "/ POST / /staff/time-observations/location and /biometric / Disabled by default; exist only with approvals / intent_id / employment.clock..." | never granted | - | - |
| `employment.clock.biometric` | 43:209 "/ POST / /staff/time-observations/location and /biometric / Disabled by default; exist only with approvals / intent_id / employment.clock..." | never granted | - | - |
| `employment.capture.read` | the specs name no holder | no holder: refused | - | - |
| `employment.time.read` | the specs name no holder | no holder: refused | - | - |
| `employment.timesheet.prepare` | 43:210 "/ POST / /staff/timesheets/{id}/approve and /corrections / Human approval or correction (new version) / intent_id; CAS / employment.times..." | named grant | NONE | `employment.timesheet.approve` |
| `employment.timesheet.approve` | 43:210 "/ POST / /staff/timesheets/{id}/approve and /corrections / Human approval or correction (new version) / intent_id; CAS / employment.times..." | named grant | REQUIRED | `employment.timesheet.prepare` |
| `employment.leave.policy.publish` | the specs name no holder | no holder: refused | - | - |
| `employment.leave.decide` | 43:212 "/ POST / /staff/leave/requests/{id}/decisions / Approve, partially approve, reject with reason / intent_id; CAS; balance ledger entry in ..." | named grant | NONE | - |
| `employment.leave.read` | 43:215 "/ GET / /staff/leave/balance/{staffId} / Exact balance from ledger / n/a / self or employment.leave.read /" | named grant | NONE | - |
| `employment.leave.emergency.record` | the specs name no holder | no holder: refused | - | - |
| `employment.assessment.criteria.publish` | the specs name no holder | no holder: refused | - | - |
| `employment.assessment.record` | 43:216 "/ POST / /staff/assessments and /{id}/responses and /{id}/appeals / Record, respond, appeal / intent_id / employment.assessment.record; e..." | named grant | NONE | - |
| `payroll.input.admit` | 43:217 "/ POST / /payroll/time-inputs / Admit approved input to a frozen cohort / intent_id; version / payroll.input.admit (feature BPA-PAYROLL) /" | named grant | REQUIRED | - |

### recruitment (RecruitmentGrantSource)

| Capability | Spec sentence (feature:line) | Proposal | MFA | Not with |
| --- | --- | --- | --- | --- |
| `recruitment.policy.manage` | 32:18 "As a authorized school hiring actor I want to publish a requisition only when its purpose, essential criteria, location and terms, compen..." | named grant | REQUIRED | - |
| `recruitment.requisition.publish` | 32:184 "/ Publish requisition / POST /recruitment/requisitions/:id/publish / recruitment.requisition.publish + tenant + school / 200 publication;..." | named grant | REQUIRED | - |
| `recruitment.application.review` | 32:188 "/ Application inbox / reviewer packet / GET /recruitment/requisitions/:id/applications, GET /recruitment/applications/:id/packet / recrui..." | named grant | NONE | - |
| `recruitment.interview.score` | 32:191 "/ Record interview score / POST /recruitment/applications/:id/assessments / recruitment.interview.score + criterion version / rejects dif..." | named grant | NONE | - |
| `recruitment.check.manage` | 32:36 "As a interviewer and applicant I want every interviewer to use the same approved criterion version with minimised notes, and any disputed..." | named grant | NONE | - |
| `recruitment.decision.record` | 32:193 "/ Record decision / POST /recruitment/applications/:id/decisions / recruitment.decision.record + conflict check / 201 decision; 409 stale..." | named grant | REQUIRED | - |
| `recruitment.offer.issue` | 32:54 "As a hiring approver and candidate I want offer, acceptance, withdrawal and rejection to be explicit idempotent states over versioned terms" | named grant | REQUIRED | - |
| `recruitment.offer.withdraw` | 32:54 "As a hiring approver and candidate I want offer, acceptance, withdrawal and rejection to be explicit idempotent states over versioned terms" | named grant | REQUIRED | - |
| `recruitment.conversion.complete` | 32:196 "/ Complete conversion / POST /recruitment/offers/:id/conversion / recruitment.conversion.complete / 201/200 employment; abandoned state; ..." | named grant | REQUIRED | - |
| `recruitment.protected-evidence.read` | 32:188 "/ Application inbox / reviewer packet / GET /recruitment/requisitions/:id/applications, GET /recruitment/applications/:id/packet / recrui..." | named grant | REQUIRED | - |

### security-operations (SECURITY_CAPABILITY_GRANTS)

| Capability | Spec sentence (feature:line) | Proposal | MFA | Not with |
| --- | --- | --- | --- | --- |
| `security.round.record` | 33:162 "/ POST / /security-ops/rounds/:roundId/observations / security.round.record + assignment / Record one checkpoint observation with provena..." | named grant, plus the module assignment or relationship check | NONE | - |
| `security.visitor.record` | 33:157 "/ POST / /security-ops/visitor-entries / security.visitor.record / Register a purpose-limited visitor entry (minimum identity per procedu..." | named grant | NONE | - |
| `security.incident.record` | 33:164 "/ POST / /security-ops/incidents / security.incident.record / Record an incident (allegation); no external effect /" | named grant | NONE | - |
| `security.incident.review` | 33:166 "/ POST / /security-ops/incidents/:id/actors / security.incident.review / Add or end an actor /" | named grant | REQUIRED | - |
| `facility.workorder.manage` | 33:167 "/ POST / /security-ops/work-orders , /:id/assign, /:id/complete / facility.workorder.manage / .complete / Create, assign, close with evid..." | named grant | NONE | - |
| `facility.workorder.complete` | 33:167 "/ POST / /security-ops/work-orders , /:id/assign, /:id/complete / facility.workorder.manage / .complete / Create, assign, close with evid..." | named grant | NONE | - |

### security-operations-incidents (SECURITY_CAPABILITY_GRANTS)

| Capability | Spec sentence (feature:line) | Proposal | MFA | Not with |
| --- | --- | --- | --- | --- |
| `privacy_incident.register.report` | feature 30 FR-043 as amended (not yet on dev); feature 36 for the SaaS rows | no school grant: platform operator authority only | - | - |
| `privacy_incident.grant.issue` | feature 30 FR-043 as amended (not yet on dev); feature 36 for the SaaS rows | no school grant: platform operator authority only | - | - |
| `privacy_incident.decision.record` | feature 30 FR-043 as amended (not yet on dev); feature 36 for the SaaS rows | no school grant: platform operator authority only | - | - |

### library (LIBRARY_CAPABILITY_GRANTS)

| Capability | Spec sentence (feature:line) | Proposal | MFA | Not with |
| --- | --- | --- | --- | --- |
| `library.catalogue.write` | 23:205 "/ Create / revise title / POST /library/titles, PATCH /library/titles/:id / Bibliographic metadata only / library.catalogue.write for the..." | named grant | NONE | - |
| `library.copy.write` | 23:206 "/ Register / retire copy / POST /library/copies, POST /library/copies/:id/retire / Scoped copy with condition / library.copy.write; ident..." | named grant | NONE | - |
| `library.licence.write` | 23:207 "/ Register / change licence / POST /library/licences, PATCH /library/licences/:id / Entitlement, concurrency, expiry / library.licence.wr..." | named grant | NONE | - |
| `library.reserve` | 23:208 "/ Reserve / cancel / POST /library/reservations, DELETE /library/reservations/:id / Capacity-protected claim / library.reserve; borrower ..." | named grant | NONE | - |
| `library.loan.commit` | 23:209 "/ Commit loan / POST /library/loans / Borrower/copy against current availability / library.loan.commit; copy, borrower and reservation al..." | named grant | NONE | - |
| `library.return.record` | 23:210 "/ Record return / POST /library/loans/:id/return / Return independent of fines / library.return.record / ZERO_OR_ONE /" | named grant | NONE | - |
| `library.loss.record` | 23:211 "/ Record / review loss / POST /library/losses, POST /library/losses/:id/review / Versioned custody fact / library.loss.record, library.lo..." | named grant | NONE | `library.loss.review` |
| `library.loss.review` | 23:211 "/ Record / review loss / POST /library/losses, POST /library/losses/:id/review / Versioned custody fact / library.loss.record, library.lo..." | named grant | NONE | `library.loss.record` |
| `library.loss.correct` | 23:120 "- FR-018 (BP-LIBRARY-LOSS-001): A lost or damaged resource MUST be recorded by an explicit human operation as a versioned custody fact an..." | named grant | NONE | `library.loss.record` |
| `library.fine.assess` | 23:212 "/ Assess fine / POST /library/fines / Obligation via finance ledger under approved policy version / library.fine.assess + finance obligat..." | named grant | REQUIRED | `library.fine.decide-appeal` |
| `library.fine.decide-appeal` | 23:116 "- FR-014 (BP-LIBRARY-FINE-APPEAL-001): A library fine dispute MUST be recorded and resolved through a reasoned review by a holder of libr..." | named grant | REQUIRED | `library.fine.assess` |

### webhook (WEBHOOK_CAPABILITY_GRANTS)

| Capability | Spec sentence (feature:line) | Proposal | MFA | Not with |
| --- | --- | --- | --- | --- |
| `webhook.configure` | 76:18 "As a school administrator registering a webhook endpoint I want BrightPath to verify the destination and secret and to re-check the resol..." | named grant | REQUIRED | - |
| `webhook.verify` | 76:18 "As a school administrator registering a webhook endpoint I want BrightPath to verify the destination and secret and to re-check the resol..." | named grant | REQUIRED | - |
| `webhook.rotate` | 76:18 "As a school administrator registering a webhook endpoint I want BrightPath to verify the destination and secret and to re-check the resol..." | named grant | REQUIRED | - |
| `webhook.revoke` | 76:18 "As a school administrator registering a webhook endpoint I want BrightPath to verify the destination and secret and to re-check the resol..." | named grant | REQUIRED | - |
| `webhook.replay` | 76:181 "/ POST / /integrations/webhooks/:id/deliveries/replay (proposed) / Capability webhook.replay (separate from configure) / Re-enqueue a bou..." | named grant | REQUIRED | - |
| `webhook.history.read` | 76:27 "As an integrating developer at a school I want every event delivered with a stable id, a schema version and a signature over the exact by..." | named grant | NONE | - |

### learner-membership (LEARNER_MEMBERSHIP_CAPABILITY_GRANTS)

| Capability | Spec sentence (feature:line) | Proposal | MFA | Not with |
| --- | --- | --- | --- | --- |
| `progression.promote` | 22:18 "As a school administrator or principal I want to record one learner's promotion as a human decision that binds policy version, evidence, ..." | named grant | REQUIRED | `progression.appeal.review` |
| `progression.repeat` | 22:28 "As a school administrator I want to record that a learner repeats a level under the policy in force" | named grant | REQUIRED | `progression.appeal.review` |
| `progression.graduate` | 22:38 "As a school administrator I want to record a graduation transition against the exact evidence the programme rule names" | named grant | REQUIRED | `progression.appeal.review` |
| `progression.reenter` | 22:194 "/ Re-enter / POST /progression/reentries / New membership referencing the prior one / progression.reenter; revalidates identity, school, ..." | named grant | REQUIRED | - |
| `progression.batch.apply` | 22:195 "/ Apply approved batch / POST /progression/batches, GET /progression/batches/:id / Apply approved decisions; per-item outcomes / progress..." | named grant | REQUIRED | - |
| `progression.correct` | 22:196 "/ Correct / appeal a decision / POST /progression/decisions/:id/corrections / Append a linked correction; never rewrite / progression.cor..." | named grant | REQUIRED | - |
| `progression.appeal.review` | 22:196 "/ Correct / appeal a decision / POST /progression/decisions/:id/corrections / Append a linked correction; never rewrite / progression.cor..." | named grant | REQUIRED | `progression.promote`, `progression.repeat`, `progression.graduate` |
| `progression.reasons.read` | 22:200 "/ Read a learner's membership and decision history / GET /progression/learners/:learnerId/history (cursor, limit <= 100) / Timeline of me..." | named grant | NONE | - |
| `transfer.in.admit` | 22:68 "As a destination school administrator I want to admit a minimum authorized transfer-in packet for one learner" | named grant | REQUIRED | - |
| `transfer.out.issue` | 22:78 "As a source school administrator I want to issue a handover/export limited to the approved packet to a confirmed destination" | named grant | REQUIRED | - |

### ict-support (ICT_GRANT_SOURCE)

| Capability | Spec sentence (feature:line) | Proposal | MFA | Not with |
| --- | --- | --- | --- | --- |
| `ict.ticket.read` | 20:28 "As a ICT support technician I want to register a device and correct its custody and user association" | named grant | NONE | - |
| `ict.ticket.create` | 20:38 "As a school staff member and ICT technician I want to raise a ticket, have it assigned and close it with a truthful outcome" | named grant | NONE | - |
| `ict.ticket.assign` | 20:166 "/ Assign ticket / POST /it-support/tickets/:ticketId/assignment / Assign to a technician in the same leaf / ict.ticket.assign for the tic..." | named grant | NONE | - |
| `ict.ticket.close` | 20:167 "/ Change ticket status / PATCH /it-support/tickets/:ticketId / Move through the closed status vocabulary; closure stores evidence class /..." | named grant | NONE | - |
| `ict.inventory.read` | 20:168 "/ List devices / GET /it-support/devices?after=&limit= / Minimized inventory / ict.inventory.read for the leaf / read-only /" | named grant | NONE | - |
| `ict.inventory.write` | 20:169 "/ Register / correct device / POST /it-support/devices, PATCH /it-support/devices/:deviceId / Register; correct custody (appends a custod..." | named grant | NONE | - |
| `ict.service.read` | 20:174 "/ List service records / GET /it-support/services?after=&limit= / Owner/status metadata only / ict.service.read for the leaf / read-only /" | named grant | NONE | - |
| `ict.service.write` | 20:170 "/ Register / update service record / POST /it-support/services, PATCH /it-support/services/:serviceId / Dependency metadata only / ict.se..." | named grant | REQUIRED | - |
| `ict.integration.propose` | 20:176 "/ Propose / apply integration change / POST /it-support/integration-changes, POST /it-support/integration-changes/:id/apply / Configurati..." | named grant | REQUIRED | `ict.integration.review`, `ict.integration.apply` |
| `ict.integration.review` | 20:175 "/ List / review integration change / GET /it-support/integration-changes?after=&limit=, POST /it-support/integration-changes/:id/review /..." | named grant | REQUIRED | `ict.integration.propose`, `ict.integration.apply` |
| `ict.integration.apply` | 20:176 "/ Propose / apply integration change / POST /it-support/integration-changes, POST /it-support/integration-changes/:id/apply / Configurati..." | named grant | REQUIRED | `ict.integration.review`, `ict.integration.propose` |
| `secret.inspect` | 20:139 "/ Capability separation / ict.support.* capabilities never include secrets, impersonation, identity recovery, provider activation, produc..." | never granted | - | - |
| `identity.impersonate` | 20:139 "/ Capability separation / ict.support.* capabilities never include secrets, impersonation, identity recovery, provider activation, produc..." | never granted | - | - |
| `identity.recover` | 20:139 "/ Capability separation / ict.support.* capabilities never include secrets, impersonation, identity recovery, provider activation, produc..." | never granted | - | - |
| `provider.activate` | 20:139 "/ Capability separation / ict.support.* capabilities never include secrets, impersonation, identity recovery, provider activation, produc..." | never granted | - | - |
| `production.access` | 20:139 "/ Capability separation / ict.support.* capabilities never include secrets, impersonation, identity recovery, provider activation, produc..." | never granted | - | - |
| `release.authority` | 20:139 "/ Capability separation / ict.support.* capabilities never include secrets, impersonation, identity recovery, provider activation, produc..." | never granted | - | - |
| `ict.ticket.list` | 20:28 "As a ICT support technician I want to register a device and correct its custody and user association" | named grant | NONE | - |
| `ict.ticket.get` | 20:28 "As a ICT support technician I want to register a device and correct its custody and user association" | named grant | NONE | - |
| `ict.ticket.status` | 20:28 "As a ICT support technician I want to register a device and correct its custody and user association" | named grant | NONE | - |
| `ict.stats.read` | 20:28 "As a ICT support technician I want to register a device and correct its custody and user association" | named grant | NONE | - |
| `ict.capabilities.read` | 20:28 "As a ICT support technician I want to register a device and correct its custody and user association" | named grant | NONE | - |
| `ict.device.list` | 20:168 "/ List devices / GET /it-support/devices?after=&limit= / Minimized inventory / ict.inventory.read for the leaf / read-only /" | named grant | NONE | - |
| `ict.device.custody.list` | 20:168 "/ List devices / GET /it-support/devices?after=&limit= / Minimized inventory / ict.inventory.read for the leaf / read-only /" | named grant | NONE | - |
| `ict.device.register` | 20:169 "/ Register / correct device / POST /it-support/devices, PATCH /it-support/devices/:deviceId / Register; correct custody (appends a custod..." | named grant | NONE | - |
| `ict.device.correct` | 20:169 "/ Register / correct device / POST /it-support/devices, PATCH /it-support/devices/:deviceId / Register; correct custody (appends a custod..." | named grant | NONE | - |
| `ict.service.list` | 20:174 "/ List service records / GET /it-support/services?after=&limit= / Owner/status metadata only / ict.service.read for the leaf / read-only /" | named grant | NONE | - |
| `ict.service.register` | 20:170 "/ Register / update service record / POST /it-support/services, PATCH /it-support/services/:serviceId / Dependency metadata only / ict.se..." | named grant | REQUIRED | - |
| `ict.service.update` | 20:170 "/ Register / update service record / POST /it-support/services, PATCH /it-support/services/:serviceId / Dependency metadata only / ict.se..." | named grant | REQUIRED | - |
| `ict.integration.list` | 20:175 "/ List / review integration change / GET /it-support/integration-changes?after=&limit=, POST /it-support/integration-changes/:id/review /..." | named grant | NONE | - |

### finance-adjustments (REFERRAL_ROLE_GRANTS)

| Capability | Spec sentence (feature:line) | Proposal | MFA | Not with |
| --- | --- | --- | --- | --- |
| `finance.settlement.record` | 18:244 "/ Record manual settlement / POST /finance/settlements/manual / Cash or bank settlement with provenance and an allocation proposal / fina..." | named grant | REQUIRED | - |
| `finance.settlement.allocate` | 18:245 "/ Allocate settlement / POST /finance/settlements/:id/allocations / Explicit allocation (see Feature 19) / finance.settlement.allocate / ..." | named grant | REQUIRED | - |
| `finance.correction.append` | 18:246 "/ Append correction / POST /finance/corrections, POST /finance/corrections/:id/approve / Linked compensating or superseding fact; approve..." | named grant | REQUIRED | `finance.correction.approve` |
| `finance.correction.approve` | 18:246 "/ Append correction / POST /finance/corrections, POST /finance/corrections/:id/approve / Linked compensating or superseding fact; approve..." | named grant | REQUIRED | `finance.correction.append` |
| `finance.report.view` | 18:248 "/ Report projection / GET /finance/reports/:kind?asOf=&after=&limit= / Complete as-of cohort, currency-grouped / finance.report.view for ..." | named grant | NONE | - |
| `finance.export.generate` | 18:249 "/ Generate / retrieve export / POST /finance/exports, GET /finance/exports/:id / Snapshot export with short-lived capability / finance.ex..." | named grant | REQUIRED | - |
| `finance.export.retrieve` | 18:249 "/ Generate / retrieve export / POST /finance/exports, GET /finance/exports/:id / Snapshot export with short-lived capability / finance.ex..." | named grant | REQUIRED | - |
| `finance.policy.threshold` | 18:250 "/ Threshold policy / POST /finance/approval-policies / Versioned thresholds / finance.policy.threshold by an approver distinct from the p..." | named grant | REQUIRED | `finance.correction.append` |
| `finance.plan.agree` | 18:251 "/ Payment plan / POST /finance/payment-plans, POST .../accept, POST .../renegotiate / Explicit states; no silent acceptance / finance.pla..." | named grant | REQUIRED | - |
| `finance.plan.referral.read` | 18:38 "As a finance preparer, principal or sponsor with a relationship I want to view a financial report projection with its scope, source versi..." | named grant | NONE | - |
| `aid.policy.publish` | 18:78 "As a aid reviewer and applicant I want to publish an aid policy, accept a minimum-data application, record a reasoned human decision, app..." | named grant | REQUIRED | - |
| `aid.application.review` | 18:78 "As a aid reviewer and applicant I want to publish an aid policy, accept a minimum-data application, record a reasoned human decision, app..." | named grant | NONE | - |
| `aid.decision.record` | 18:78 "As a aid reviewer and applicant I want to publish an aid policy, accept a minimum-data application, record a reasoned human decision, app..." | named grant | REQUIRED | `aid.appeal.decide` |
| `aid.credit.apply` | 18:78 "As a aid reviewer and applicant I want to publish an aid policy, accept a minimum-data application, record a reasoned human decision, app..." | named grant | REQUIRED | - |
| `aid.appeal.decide` | 18:78 "As a aid reviewer and applicant I want to publish an aid policy, accept a minimum-data application, record a reasoned human decision, app..." | named grant | REQUIRED | `aid.decision.record` |
| `aid.credit.sponsor.read` | 18:38 "As a finance preparer, principal or sponsor with a relationship I want to view a financial report projection with its scope, source versi..." | no grant: own right (subject, participant or relationship check) | - | - |

### activities (ACTIVITY_CAPABILITY_GRANTS)

| Capability | Spec sentence (feature:line) | Proposal | MFA | Not with |
| --- | --- | --- | --- | --- |
| `activity.event.schedule` | 03:36 "As an activity coordinator I want to create and reschedule versioned events inside my school and safeguarding scope" | named grant | NONE | - |
| `activity.participation.record` | 03:27 "As an activity coordinator I want to enrol an eligible learner in an activity only when consent, custody and eligibility facts hold" | named grant | NONE | - |
| `activity.participation.withdraw` | 03:27 "As an activity coordinator I want to enrol an eligible learner in an activity only when consent, custody and eligibility facts hold" | named grant | NONE | - |
| `activity.result.record` | 03:45 "As an activity coordinator I want to record a result with its source and to correct it later through a versioned correction" | named grant | NONE | - |
| `activity.result.correct` | 03:45 "As an activity coordinator I want to record a result with its source and to correct it later through a versioned correction" | named grant | NONE | - |
| `activity.recognition.publish` | 03:54 "As an authorized publisher (school administrator or designated staff) I want to publish a minimized recognition projection of a private r..." | named grant | REQUIRED | - |
| `activity.recognition.withdraw` | 03:54 "As an authorized publisher (school administrator or designated staff) I want to publish a minimized recognition projection of a private r..." | named grant | REQUIRED | - |
| `activity.media.publish` | 03:63 "As an authorized publisher I want to publish one specific scanned image of a learner only under current learner-purpose consent and an un..." | named grant | REQUIRED | - |
| `activity.media.withdraw` | 03:63 "As an authorized publisher I want to publish one specific scanned image of a learner only under current learner-purpose consent and an un..." | named grant | REQUIRED | - |
| `activity.event.read` | the specs name no holder | no holder: refused | - | - |
| `activity.participation.read` | the specs name no holder | no holder: refused | - | - |
| `activity.result.read` | the specs name no holder | no holder: refused | - | - |

### admissions (ADMISSIONS_CAPABILITY_GRANTS)

| Capability | Spec sentence (feature:line) | Proposal | MFA | Not with |
| --- | --- | --- | --- | --- |
| `admissions.evidence_request` | 04:27 "As an admissions reviewer I want to request necessary evidence with a purpose and deadline and to record a review state without deciding" | named grant | NONE | - |
| `admissions.evidence_receive` | 04:27 "As an admissions reviewer I want to request necessary evidence with a purpose and deadline and to record a review state without deciding" | named grant | NONE | - |
| `admissions.evidence_verify` | 04:27 "As an admissions reviewer I want to request necessary evidence with a purpose and deadline and to record a review state without deciding" | named grant | NONE | - |
| `admissions.review` | 04:27 "As an admissions reviewer I want to request necessary evidence with a purpose and deadline and to record a review state without deciding" | named grant | NONE | - |
| `admissions.capacity_reserve` | 04:45 "As a registrar I want capacity to be reserved and released atomically with the state, idempotency and audit result" | named grant | NONE | - |
| `admissions.decide` | 04:36 "As an authorized admissions decision-maker I want to record one human decision with source-linked reasons under current evidence, capacit..." | named grant | REQUIRED | `admissions.appeal_resolve` |
| `admissions.offer_issue` | 04:54 "As a registrar and applicant (or authorized representative) I want to issue a versioned offer with exact terms and deadline and to accept..." | named grant | REQUIRED | - |
| `admissions.offer_respond` | 04:63 "As an applicant, registrar or appeals reviewer I want to correct a record, withdraw, apply a policy expiry or appeal a decision through a..." | no grant: own right (subject, participant or relationship check) | - | - |
| `admissions.application_withdraw` | 04:63 "As an applicant, registrar or appeals reviewer I want to correct a record, withdraw, apply a policy expiry or appeal a decision through a..." | no grant: own right (subject, participant or relationship check) | - | - |
| `admissions.correct` | 04:63 "As an applicant, registrar or appeals reviewer I want to correct a record, withdraw, apply a policy expiry or appeal a decision through a..." | named grant | REQUIRED | - |
| `admissions.appeal_file` | 04:63 "As an applicant, registrar or appeals reviewer I want to correct a record, withdraw, apply a policy expiry or appeal a decision through a..." | no grant: own right (subject, participant or relationship check) | - | - |
| `admissions.appeal_resolve` | 04:63 "As an applicant, registrar or appeals reviewer I want to correct a record, withdraw, apply a policy expiry or appeal a decision through a..." | named grant | REQUIRED | `admissions.decide` |
| `admissions.lead_review` | 04:81 "As an assigned lead owner I want to record one authorized contact attempt and disposition for an accepted lead" | named grant | NONE | - |
| `admissions.application_read` | the specs name no holder | no holder: refused | - | - |
| `admissions.lead_follow_up` | 04:81 "As an assigned lead owner I want to record one authorized contact attempt and disposition for an accepted lead" | named grant | NONE | - |
| `admissions.lead_convert` | 04:81 "As an assigned lead owner I want to record one authorized contact attempt and disposition for an accepted lead" | named grant | NONE | - |

### alumni-outcomes (ALUMNI_OUTCOME_GRANT_READER)

| Capability | Spec sentence (feature:line) | Proposal | MFA | Not with |
| --- | --- | --- | --- | --- |
| `alumni.outcomes.metric.activate` | the specs name no holder | no holder: refused | - | - |
| `alumni.outcomes.metric.read` | the specs name no holder | no holder: refused | - | - |
| `alumni.outcomes.metric.withdraw` | the specs name no holder | no holder: refused | - | - |
| `alumni.outcomes.metric.kill_switch` | the specs name no holder | no holder: refused | - | - |
| `alumni.outcomes.cohort.freeze` | the specs name no holder | no holder: refused | - | - |
| `alumni.outcomes.employment.read` | 49:27 "As a registrar, researcher or regulator reader I want to employment and salary outcomes to include nonrespondents in the approved denomin..." | refused until ruled one by one: may reach beyond one school | - | - |
| `alumni.outcomes.geography.read` | 49:27 "As a registrar, researcher or regulator reader I want to employment and salary outcomes to include nonrespondents in the approved denomin..." | refused until ruled one by one: may reach beyond one school | - | - |
| `alumni.chapters.create` | 49:36 "As a alumnus and chapter organizer I want to only consented coarse location to be used, with a minimum cohort, and a regional chapter to ..." | named grant | NONE | - |
| `alumni.chapters.approve` | the specs name no holder | no holder: refused | - | - |
| `alumni.chapters.read` | the specs name no holder | no holder: refused | - | - |
| `alumni.outcomes.regulator.submit` | 49:54 "As a institution submitting outcomes to a regulator and marketing staff I want to a regulator submission to use that regulator's current ..." | refused until ruled one by one: may reach beyond one school | - | - |
| `alumni.outcomes.regulator.correct` | 49:54 "As a institution submitting outcomes to a regulator and marketing staff I want to a regulator submission to use that regulator's current ..." | refused until ruled one by one: may reach beyond one school | - | - |
| `alumni.journeys.read` | the specs name no holder | no holder: refused | - | - |
| `alumni.international.wire.initiate` | the specs name no holder | no holder: refused | - | - |
| `alumni.international.wire.reconcile` | the specs name no holder | no holder: refused | - | - |

### alumni-onboarding-events-contribution (ALUMNI_OEC_GRANT_RESOLVER)

| Capability | Spec sentence (feature:line) | Proposal | MFA | Not with |
| --- | --- | --- | --- | --- |
| `alumni.invite` | 48:207 "/ POST / /alumni/invitations / Issue an invitation to a verified destination / Idempotency-Key; rate limited / alumni.invite + eligibility /" | named grant | REQUIRED | - |
| `alumni.field.publication.review` | the specs name no holder | no holder: refused | - | - |
| `finance.fund.allocate` | 48:210 "/ POST / /finance/fund-allocations / Allocate a settled contribution to a restricted fund / Idempotency-Key; lock on settlement; exact-mo..." | named grant | REQUIRED | `alumni.contribution.accept` |
| `finance.fund.correct` | 48:211 "/ POST / /finance/fund-allocations/{id}/corrections / Append a linked correction / intent_id / finance.fund.correct /" | named grant | REQUIRED | - |
| `alumni.contribution.accept` | 44:145 "/ POST / /alumni/contributions/{id}/accept / Version an acceptance under the valuation policy (in-kind) or offer acceptance (engagement) ..." | refused until ruled one by one: may reach beyond one school | - | - |
| `alumni.contribution.schedule` | 44:27 "As a alumni-programme administrator I want to each contribution record to reference exactly one finance, in-kind or engagement aggregate ..." | refused until ruled one by one: may reach beyond one school | - | - |
| `alumni.contribution.verify` | 44:36 "As a finance approver I want to a donation to count as received money, and to produce a receipt, only when it resolves to an exact financ..." | refused until ruled one by one: may reach beyond one school | - | - |
| `alumni.event.publish` | 48:72 "As a authorized event publisher I want to publish one exact media version only for the approved object/field audience and each identifiab..." | named grant | REQUIRED | - |
| `alumni.event.operate` | 48:214 "/ POST / /alumni/events/{id}/check-ins and /check-ins/{id}/corrections / Check-in evidence and corrections / intent_id; one valid item re..." | refused until ruled one by one: may reach beyond one school | - | - |
| `alumni.event.attendance` | 48:214 "/ POST / /alumni/events/{id}/check-ins and /check-ins/{id}/corrections / Check-in evidence and corrections / intent_id; one valid item re..." | refused until ruled one by one: may reach beyond one school | - | - |
| `alumni.event.media.publish` | 48:216 "/ POST / /alumni/events/{id}/media and /media/{id}/publish / Draft and publish a media version / intent_id; subject consent check / alumn..." | named grant | REQUIRED | - |
| `alumni.event.thanks.author` | 48:218 "/ POST / /alumni/events/{id}/thanks and /thanks/{id}/dispatch / Compose and dispatch a thank-you / intent_id; consent re-check at dispatc..." | named grant | NONE | - |
| `alumni.event.thanks.dispatch` | 48:218 "/ POST / /alumni/events/{id}/thanks and /thanks/{id}/dispatch / Compose and dispatch a thank-you / intent_id; consent re-check at dispatc..." | refused until ruled one by one: may reach beyond one school | - | - |
| `alumni.onboarding.enabled` | 48:332 "- Flag. alumni.onboarding.enabled, alumni.fundalloc.enabled, alumni.eventops.enabled, server-evaluated from the signed profile; off means..." | not a capability (release flag): refused | - | - |
| `alumni.fundalloc.enabled` | 48:332 "- Flag. alumni.onboarding.enabled, alumni.fundalloc.enabled, alumni.eventops.enabled, server-evaluated from the signed profile; off means..." | not a capability (release flag): refused | - | - |
| `alumni.eventops.enabled` | 48:332 "- Flag. alumni.onboarding.enabled, alumni.fundalloc.enabled, alumni.eventops.enabled, server-evaluated from the signed profile; off means..." | not a capability (release flag): refused | - | - |

### alumni-directory-mentorship (ALUMNI_DM_CAPABILITY_GRANTS)

| Capability | Spec sentence (feature:line) | Proposal | MFA | Not with |
| --- | --- | --- | --- | --- |
| `alumni.directory.search` | 45:162 "/ GET / /alumni/directory / Keyset-paged search (limit <= 100, default 25) over published fields / n/a; throttled per principal / tenant ..." | named grant | NONE | - |
| `alumni.directory.read` | 45:162 "/ GET / /alumni/directory / Keyset-paged search (limit <= 100, default 25) over published fields / n/a; throttled per principal / tenant ..." | named grant | NONE | - |
| `alumni.directory.export` | the specs name no holder | no holder: refused | - | - |
| `mentorship.offer` | 45:27 "As a alumnus I want to withdrawing a field grant, changing audience or losing a relationship to take effect on direct lookup, search, cou..." | no grant: own right (subject, participant or relationship check) | - | - |
| `mentorship.request` | 45:27 "As a alumnus I want to withdrawing a field grant, changing audience or losing a relationship to take effect on direct lookup, search, cou..." | no grant: own right (subject, participant or relationship check) | - | - |
| `mentorship.review` | 45:169 "/ POST / /mentorship/proposals/{id}/review / Human decision with conflict, suitability, disclosure, consent / intent_id; CAS on version /..." | named grant | NONE | - |
| `mentorship.participate` | 45:27 "As a alumnus I want to withdrawing a field grant, changing audience or losing a relationship to take effect on direct lookup, search, cou..." | no grant: own right (subject, participant or relationship check) | - | - |
| `mentorship.report` | 45:173 "/ GET / /mentorship/programme-report / Measures under an approved inventory / disclosure policy; completeness metadata / mentorship.report /" | named grant | NONE | - |
| `mentorship.inventory.approve` | 45:45 "As a alumni-programme owner I want to mentors to opt in, eligible learners to request mentorship under age and guardian rules, explainabl..." | named grant | REQUIRED | - |
| `alumni.story.publish` | 45:174 "/ POST / /alumni/success-stories / Draft and publish a verified story / intent_id; claim + subject authority / alumni.story.publish /" | named grant | REQUIRED | - |

### alumni-profile-consent (ALUMNI_FIELD_GRANTS)

| Capability | Spec sentence (feature:line) | Proposal | MFA | Not with |
| --- | --- | --- | --- | --- |
| `alumni.profile_consent.grant_status.read` | 50:54 "As a registrar and auditor I want to each alumnus programme association to reference the exact scoped immutable award, and profile, conse..." | named grant | NONE | - |
| `alumni.profile_consent.history.read` | 50:54 "As a registrar and auditor I want to each alumnus programme association to reference the exact scoped immutable award, and profile, conse..." | named grant | NONE | - |
| `alumni.profile_consent.award.link` | 50:54 "As a registrar and auditor I want to each alumnus programme association to reference the exact scoped immutable award, and profile, conse..." | named grant | NONE | - |
| `alumni.profile_consent.directory.administer` | 50:36 "As a alumnus and school administrator I want to verified email and phone values to live in a purpose-bound partition, external profile li..." | named grant | REQUIRED | - |
| `alumni.profile_consent.free_text.correct` | the specs name no holder | no holder: refused | - | - |

### alumni-events (ALUMNI_EVENT_GRANT_SOURCE)

| Capability | Spec sentence (feature:line) | Proposal | MFA | Not with |
| --- | --- | --- | --- | --- |
| `alumni.event.create` | 46:216 "/ POST / /alumni/events / Create a draft with local interval, zone, location reference, policy refs / Idempotency-Key + intent_id / tenan..." | named grant | NONE | - |
| `alumni.event.update` | 46:217 "/ PATCH / /alumni/events/{id} / New version of a draft or published event (CAS expected_version) / intent_id / alumni.event.update /" | named grant | NONE | - |
| `alumni.event.publish` | 46:218 "/ POST / /alumni/events/{id}/versions/{v}/publish / Publish the exact version (audience rule server-evaluated) / intent_id / alumni.event..." | named grant | REQUIRED | - |
| `alumni.event.read` | the specs name no holder | no holder: refused | - | - |
| `alumni.event.reserve` | 46:45 "As a alumnus registering for an event I want to racing registration and waitlist requests to yield one versioned reservation result with ..." | no grant: own right (subject, participant or relationship check) | - | - |
| `alumni.event.operate` | 46:223 "/ POST / /alumni/events/{id}/check-ins / Record check-in evidence / intent_id; one valid item retained / alumni.event.operate + exact eve..." | refused until ruled one by one: may reach beyond one school | - | - |
| `alumni.event.attendance` | 46:225 "/ POST / /alumni/events/{id}/attendance-decisions / Reasoned, versioned attendance decision from evidence / intent_id; CAS / alumni.event..." | refused until ruled one by one: may reach beyond one school | - | - |
| `alumni.event.policy.manage` | 46:227 "/ POST / /alumni/registration-policies (+ /{id}/versions) / Create or version a registration/capacity policy (capacity, window, waitlist,..." | named grant | NONE | - |
| `alumni.event.accommodation.record` | 46:231 "/ POST / /alumni/reservations/{id}/accommodation / Record an accommodation/dietary adjustment: operational text in the normal partition, ..." | refused until ruled one by one: may reach beyond one school | - | - |
| `alumni.event.accommodation.basis.read` | the specs name no holder | no holder: refused | - | - |
| `alumni.event.fee.read` | 46:36 "As a event creator and finance preparer I want to registration windows and capacity to come from a versioned reservation policy and any f..." | named grant | NONE | - |

### alumni-jobs-community (ALUMNI_DISPATCH_POLICY_PORTS)

| Capability | Spec sentence (feature:line) | Proposal | MFA | Not with |
| --- | --- | --- | --- | --- |
| `alumni.job.post` | 47:139 "/ Poster / Only a verified principal with alumni.job.post posts, within their own school scope; a poster cannot post to another leaf's au..." | named grant, plus the module assignment or relationship check | NONE | `alumni.job.moderate` |
| `alumni.job.moderate` | 47:168 "/ POST / /alumni/jobs/{id}/moderation / Moderator decision with reason / intent_id; CAS / alumni.job.moderate; not the poster /" | named grant | NONE | `alumni.job.post` |
| `alumni.newsletter.compose` | 47:173 "/ POST / /alumni/newsletters / /{id}/approve / Compose and approve content / intent_id / alumni.newsletter.compose / approve /" | named grant | NONE | `alumni.newsletter.approve` |
| `alumni.newsletter.approve` | 47:173 "/ POST / /alumni/newsletters / /{id}/approve / Compose and approve content / intent_id / alumni.newsletter.compose / approve /" | named grant | REQUIRED | `alumni.newsletter.compose` |
| `alumni.comms.emergency` | 47:143 "/ Emergency / alumni.comms.emergency is a distinct capability, never implied by newsletter or admin roles. /" | named grant | REQUIRED | - |
| `alumni.community.link` | 47:176 "/ POST / /alumni/community-links / Publish an external link with owner, notices, exit / intent_id; validates fields / alumni.community.li..." | named grant | REQUIRED | - |
| `alumni.jobs.enabled` | 47:282 "- Flag. alumni.jobs.enabled, alumni.comms.enabled, alumni.community.enabled, server-evaluated from the signed profile; off means absent." | not a capability (release flag): refused | - | - |
| `alumni.comms.enabled` | 47:282 "- Flag. alumni.jobs.enabled, alumni.comms.enabled, alumni.community.enabled, server-evaluated from the signed profile; off means absent." | not a capability (release flag): refused | - | - |
| `alumni.community.enabled` | 47:282 "- Flag. alumni.jobs.enabled, alumni.comms.enabled, alumni.community.enabled, server-evaluated from the signed profile; off means absent." | not a capability (release flag): refused | - | - |

### lms-analytics-recognition (AnalyticsCapabilityGrantSource)

| Capability | Spec sentence (feature:line) | Proposal | MFA | Not with |
| --- | --- | --- | --- | --- |
| `analytics.participation.indicators.read` | 63:18 "As a teacher or school administrator reading engagement information I want to see participation indicators that are defined, versioned, s..." | named grant, plus the module assignment or relationship check | NONE | - |
| `analytics.participation.contest.raise` | 63:18 "As a teacher or school administrator reading engagement information I want to see participation indicators that are defined, versioned, s..." | no grant: own right (subject, participant or relationship check) | - | - |
| `analytics.participation.contest.review` | 63:18 "As a teacher or school administrator reading engagement information I want to see participation indicators that are defined, versioned, s..." | named grant, plus the module assignment or relationship check | NONE | - |
| `analytics.participation.collection_policy.manage` | 63:18 "As a teacher or school administrator reading engagement information I want to see participation indicators that are defined, versioned, s..." | named grant | REQUIRED | - |
| `analytics.support_cue.generate` | 63:28 "As a teacher or pastoral lead I want to receive explainable low-engagement support cues that show their source limits and need my review" | named grant, plus the module assignment or relationship check | NONE | - |
| `analytics.support_cue.review` | 63:28 "As a teacher or pastoral lead I want to receive explainable low-engagement support cues that show their source limits and need my review" | named grant, plus the module assignment or relationship check | NONE | - |
| `recognition.definition.author` | 63:38 "As a school administrator approving recognition and teacher awarding it I want to publish a badge only under an approved accessible recog..." | named grant | NONE | `recognition.definition.approve` |
| `recognition.definition.approve` | 63:38 "As a school administrator approving recognition and teacher awarding it I want to publish a badge only under an approved accessible recog..." | named grant | REQUIRED | `recognition.definition.author` |
| `recognition.award.publish` | 63:38 "As a school administrator approving recognition and teacher awarding it I want to publish a badge only under an approved accessible recog..." | named grant, plus the module assignment or relationship check | REQUIRED | - |
| `recognition.award.correct` | 63:38 "As a school administrator approving recognition and teacher awarding it I want to publish a badge only under an approved accessible recog..." | named grant, plus the module assignment or relationship check | NONE | - |
| `recognition.audience.read` | 63:38 "As a school administrator approving recognition and teacher awarding it I want to publish a badge only under an approved accessible recog..." | named grant, plus the module assignment or relationship check | NONE | - |
| `recognition.audience.read_assigned` | 63:38 "As a school administrator approving recognition and teacher awarding it I want to publish a badge only under an approved accessible recog..." | named grant, plus the module assignment or relationship check | NONE | - |
| `recognition.audience.read_own` | 63:38 "As a school administrator approving recognition and teacher awarding it I want to publish a badge only under an approved accessible recog..." | no grant: own right (subject, participant or relationship check) | - | - |

### lms-quiz-model (LMS_QUIZ_CAPABILITY_GRANTS)

| Capability | Spec sentence (feature:line) | Proposal | MFA | Not with |
| --- | --- | --- | --- | --- |
| `lms.quiz.author` | 71:18 "As a teacher or lecturer with a current staff assignment I want to create a quiz on exactly one scoped delivery anchor with a versioned a..." | named grant, plus the module assignment or relationship check | NONE | - |
| `lms.quiz.key.write` | 71:36 "As a examiner and learner I want to answer keys and rubrics to live in a protected audited partition and explanations to be disclosed onl..." | named grant, plus the module assignment or relationship check | REQUIRED | - |
| `lms.quiz.key.read` | 71:36 "As a examiner and learner I want to answer keys and rubrics to live in a protected audited partition and explanations to be disclosed onl..." | named grant, plus the module assignment or relationship check | REQUIRED | - |

### lms-quiz-journey (LMS_QUIZ_CAPABILITY_GRANTS)

| Capability | Spec sentence (feature:line) | Proposal | MFA | Not with |
| --- | --- | --- | --- | --- |
| `lms.quiz.publish` | 70:18 "As a teacher with a current staff assignment and quiz-publication capability I want to create a draft quiz, add versioned question types ..." | named grant, plus the module assignment or relationship check | REQUIRED | - |
| `lms.quiz.attempts_read` | 70:18 "As a teacher with a current staff assignment and quiz-publication capability I want to create a draft quiz, add versioned question types ..." | named grant, plus the module assignment or relationship check | NONE | - |
| `lms.attempt.extend` | 70:18 "As a teacher with a current staff assignment and quiz-publication capability I want to create a draft quiz, add versioned question types ..." | named grant, plus the module assignment or relationship check | NONE | - |
| `lms.attempt.reconcile` | 70:18 "As a teacher with a current staff assignment and quiz-publication capability I want to create a draft quiz, add versioned question types ..." | named grant, plus the module assignment or relationship check | NONE | - |

### lms-assignment-model (LMS_CAPABILITY_GRANT_SOURCE)

| Capability | Spec sentence (feature:line) | Proposal | MFA | Not with |
| --- | --- | --- | --- | --- |
| `lms.assignment.publish` | 65:18 "As a class teacher or lecturer with a current staff assignment I want to create an assignment that belongs to exactly one tertiary course..." | named grant, plus the module assignment or relationship check | REQUIRED | - |
| `lms.assignment.extend` | 65:18 "As a class teacher or lecturer with a current staff assignment I want to create an assignment that belongs to exactly one tertiary course..." | named grant, plus the module assignment or relationship check | NONE | - |
| `lms.assignment.attempt.create` | 65:45 "As a learner (later profile) and auditor I want to each submission attempt to have one stable identity, an authoritative receipt that a r..." | no grant: own right (subject, participant or relationship check) | - | - |
| `lms.assignment.attempt.withdraw` | 65:45 "As a learner (later profile) and auditor I want to each submission attempt to have one stable identity, an authoritative receipt that a r..." | no grant: own right (subject, participant or relationship check) | - | - |
| `lms.assignment.attempt.audit.read` | the specs name no holder | no holder: refused | - | - |
| `lms.assignment.lateness.read` | 64:48 "As a school administrator or teacher reviewing late work I want to see authoritative receipt time, assignment version, extension version ..." | named grant, plus the module assignment or relationship check | NONE | - |
| `lms.assignment.lateness.decide` | 64:48 "As a school administrator or teacher reviewing late work I want to see authoritative receipt time, assignment version, extension version ..." | named grant, plus the module assignment or relationship check | NONE | - |

### lms-assignment-journey (LMS_CAPABILITY_GRANT_SOURCE)

| Capability | Spec sentence (feature:line) | Proposal | MFA | Not with |
| --- | --- | --- | --- | --- |
| `assignment.publish` | 64:129 "/ Publish / Caller needs capability assignment.publish (name assigned by the operation catalogue) AND a current staff assignment to the t..." | named grant, plus the module assignment or relationship check | REQUIRED | - |
| `assignment.grade` | 64:131 "/ Grade / return / publish result / Needs assignment.grade plus current staff assignment to the submission's class/offering; the approval..." | named grant, plus the module assignment or relationship check | NONE | - |
| `assignment.extend` | 64:132 "/ Extension / lateness review / Needs assignment.extend or assignment.lateness.review; a teacher may extend only for learners in their ow..." | named grant, plus the module assignment or relationship check | NONE | - |
| `assignment.lateness.review` | 64:132 "/ Extension / lateness review / Needs assignment.extend or assignment.lateness.review; a teacher may extend only for learners in their ow..." | named grant, plus the module assignment or relationship check | NONE | - |

### lms-forum (LMS_CAPABILITY_GRANT_SOURCE)

| Capability | Spec sentence (feature:line) | Proposal | MFA | Not with |
| --- | --- | --- | --- | --- |
| `lms.forum.review` | 68:18 "As a teacher or lecturer with a current staff assignment I want to create a forum anchored to exactly one course offering or class in my ..." | named grant, plus the module assignment or relationship check | NONE | - |
| `lms.forum.publish` | 68:18 "As a teacher or lecturer with a current staff assignment I want to create a forum anchored to exactly one course offering or class in my ..." | named grant, plus the module assignment or relationship check | REQUIRED | - |
| `lms.forum.manage` | 68:18 "As a teacher or lecturer with a current staff assignment I want to create a forum anchored to exactly one course offering or class in my ..." | named grant, plus the module assignment or relationship check | NONE | - |
| `lms.forum.read_drafts` | 68:18 "As a teacher or lecturer with a current staff assignment I want to create a forum anchored to exactly one course offering or class in my ..." | named grant, plus the module assignment or relationship check | NONE | - |
| `lms.topic.pin` | 68:27 "As a author and moderator I want to topics to be versioned rich text that renders safely, with pin/unpin and lock/unlock as attributable ..." | named grant, plus the module assignment or relationship check | NONE | - |
| `lms.topic.lock` | 68:27 "As a author and moderator I want to topics to be versioned rich text that renders safely, with pin/unpin and lock/unlock as attributable ..." | named grant, plus the module assignment or relationship check | NONE | - |
| `lms.reply.endorse` | 68:36 "As a academic contributor and safeguarding lead I want to replies and endorsed answers to have distinct moderation, safeguarding and appe..." | named grant, plus the module assignment or relationship check | NONE | - |
| `lms.contribution.report_review` | 68:36 "As a academic contributor and safeguarding lead I want to replies and endorsed answers to have distinct moderation, safeguarding and appe..." | named grant, plus the module assignment or relationship check | NONE | - |
| `lms.safeguarding.read` | 68:36 "As a academic contributor and safeguarding lead I want to replies and endorsed answers to have distinct moderation, safeguarding and appe..." | named grant | REQUIRED | - |

### lms-discussion (LMS_CAPABILITY_GRANT_SOURCE)

| Capability | Spec sentence (feature:line) | Proposal | MFA | Not with |
| --- | --- | --- | --- | --- |
| `lms.discussion.topic.draft` | 67:18 "As a class or course participant with topic-authoring authority I want to request a topic draft and have an authorized publication transi..." | named grant, plus the module assignment or relationship check | NONE | - |
| `lms.discussion.topic.publish` | 67:18 "As a class or course participant with topic-authoring authority I want to request a topic draft and have an authorized publication transi..." | named grant, plus the module assignment or relationship check | REQUIRED | - |
| `lms.discussion.reply` | 67:27 "As a participant with current topic, parent-reply and audience authority I want to create one attributable, bounded, versioned reply inde..." | no grant: own right (subject, participant or relationship check) | - | - |
| `lms.discussion.read` | 67:27 "As a participant with current topic, parent-reply and audience authority I want to create one attributable, bounded, versioned reply inde..." | no grant: own right (subject, participant or relationship check) | - | - |
| `lms.discussion.moderation.read` | 67:36 "As a participant or moderator I want to report, quarantine, block, escalate, correct and appeal through distinct operations, each with ex..." | named grant, plus the module assignment or relationship check | NONE | - |
| `lms.discussion.report` | 67:36 "As a participant or moderator I want to report, quarantine, block, escalate, correct and appeal through distinct operations, each with ex..." | no grant: own right (subject, participant or relationship check) | - | - |
| `lms.discussion.quarantine` | 67:36 "As a participant or moderator I want to report, quarantine, block, escalate, correct and appeal through distinct operations, each with ex..." | named grant, plus the module assignment or relationship check | NONE | - |
| `lms.discussion.block` | 67:36 "As a participant or moderator I want to report, quarantine, block, escalate, correct and appeal through distinct operations, each with ex..." | no grant: own right (subject, participant or relationship check) | - | - |
| `lms.discussion.escalate` | 67:36 "As a participant or moderator I want to report, quarantine, block, escalate, correct and appeal through distinct operations, each with ex..." | named grant, plus the module assignment or relationship check | NONE | - |
| `lms.discussion.safeguarding.read` | 67:36 "As a participant or moderator I want to report, quarantine, block, escalate, correct and appeal through distinct operations, each with ex..." | named grant | REQUIRED | - |
| `lms.discussion.correct` | 67:36 "As a participant or moderator I want to report, quarantine, block, escalate, correct and appeal through distinct operations, each with ex..." | named grant, plus the module assignment or relationship check | NONE | - |
| `lms.discussion.appeal` | 67:36 "As a participant or moderator I want to report, quarantine, block, escalate, correct and appeal through distinct operations, each with ex..." | no grant: own right (subject, participant or relationship check) | - | - |
| `lms.discussion.pin` | 67:45 "As a curator, moderator or academic contributor I want to pin one exact contribution, lock or reopen one exact thread, and endorse one ex..." | named grant, plus the module assignment or relationship check | NONE | - |
| `lms.discussion.lock` | 67:45 "As a curator, moderator or academic contributor I want to pin one exact contribution, lock or reopen one exact thread, and endorse one ex..." | named grant, plus the module assignment or relationship check | NONE | - |
| `lms.discussion.reopen` | 67:45 "As a curator, moderator or academic contributor I want to pin one exact contribution, lock or reopen one exact thread, and endorse one ex..." | named grant, plus the module assignment or relationship check | NONE | - |
| `lms.discussion.endorse` | 67:45 "As a curator, moderator or academic contributor I want to pin one exact contribution, lock or reopen one exact thread, and endorse one ex..." | named grant, plus the module assignment or relationship check | NONE | - |
| `lms.discussion.retention.execute` | 67:54 "As a retention worker with separate authority I want to execute one approved content/evidence retention plan respecting holds, purpose, t..." | named grant | REQUIRED | - |
| `lms.unlocking.graph.write` | 67:63 "As a teacher configuring sequential unlocking and learner progressing I want to module access to depend on versioned prerequisites and au..." | named grant, plus the module assignment or relationship check | NONE | - |
| `lms.unlocking.state.read` | 67:63 "As a teacher configuring sequential unlocking and learner progressing I want to module access to depend on versioned prerequisites and au..." | named grant, plus the module assignment or relationship check | NONE | - |
| `lms.unlocking.override` | 67:63 "As a teacher configuring sequential unlocking and learner progressing I want to module access to depend on versioned prerequisites and au..." | named grant, plus the module assignment or relationship check | REQUIRED | - |

### lms-offline (LMS_CAPABILITY_GRANT_SOURCE)

| Capability | Spec sentence (feature:line) | Proposal | MFA | Not with |
| --- | --- | --- | --- | --- |
| `lms.offline.preload.authorize` | 69:18 "As a school administrator and learner on a shared low-end phone I want to LMS content to be cached on a device only when its byte bound, ..." | named grant | NONE | - |
| `lms.offline.lease.renew` | 69:18 "As a school administrator and learner on a shared low-end phone I want to LMS content to be cached on a device only when its byte bound, ..." | named grant | NONE | - |
| `lms.offline.lease.revoke` | 69:18 "As a school administrator and learner on a shared low-end phone I want to LMS content to be cached on a device only when its byte bound, ..." | named grant | NONE | - |
| `lms.offline.quiz.package` | 69:27 "As a assessment owner I want to quizzes to be unavailable offline until the attempt package, anti-replay, answer-key leakage, crash, cloc..." | named grant, plus the module assignment or relationship check | NONE | - |
| `lms.media.representations.read` | 69:45 "As a learner on a metered connection I want to media representations to be chosen by measured compatibility with accessible alternatives,..." | no grant: own right (subject, participant or relationship check) | - | - |
| `lms.material.print` | the specs name no holder | no holder: refused | - | - |
| `lms.offline.transfer.reserve` | 69:45 "As a learner on a metered connection I want to media representations to be chosen by measured compatibility with accessible alternatives,..." | no grant: own right (subject, participant or relationship check) | - | - |
| `release.lms.claims.read` | the specs name no holder | no holder: refused | - | - |

### lms-video-provider (VIDEO_RECORDING_CAPABILITY_GRANTS)

| Capability | Spec sentence (feature:line) | Proposal | MFA | Not with |
| --- | --- | --- | --- | --- |
| `lms-video-provider.profile.read` | 72:18 "As a platform operator and school administrator I want to every video operation (schedule, join, recording) to be enabled only when its p..." | named grant | NONE | - |
| `lms-video-provider.lesson.schedule` | 72:27 "As a teacher with a current assignment I want to schedule the exact school-local lesson interval for a server-derived audience and have e..." | named grant, plus the module assignment or relationship check | NONE | - |
| `lms-video-provider.lesson.list` | 72:27 "As a teacher with a current assignment I want to schedule the exact school-local lesson interval for a server-derived audience and have e..." | named grant, plus the module assignment or relationship check | NONE | - |
| `lms-video-provider.lesson.join` | 72:45 "As a host teacher and data protection lead I want to recording to require separate lawful-purpose and participant-notice authority, minor..." | no grant: own right (subject, participant or relationship check) | - | - |
| `lms-video-provider.participation.read` | 72:36 "As a teacher and registrar I want to authenticated provider join and leave signals to be minimized, reconciled and kept as participation ..." | named grant, plus the module assignment or relationship check | NONE | - |
| `lms-video-provider.recording.start` | 72:45 "As a host teacher and data protection lead I want to recording to require separate lawful-purpose and participant-notice authority, minor..." | named grant, plus the module assignment or relationship check | REQUIRED | - |
| `lms-video-provider.recording.stop` | 72:45 "As a host teacher and data protection lead I want to recording to require separate lawful-purpose and participant-notice authority, minor..." | named grant, plus the module assignment or relationship check | REQUIRED | - |
| `lms-video-provider.recording.emergency_stop` | 72:45 "As a host teacher and data protection lead I want to recording to require separate lawful-purpose and participant-notice authority, minor..." | named grant, plus the module assignment or relationship check | REQUIRED | - |
| `lms-video-provider.recording.consent` | 72:45 "As a host teacher and data protection lead I want to recording to require separate lawful-purpose and participant-notice authority, minor..." | no grant: own right (subject, participant or relationship check) | - | - |
| `lms-video-provider.recording.withdraw` | 72:45 "As a host teacher and data protection lead I want to recording to require separate lawful-purpose and participant-notice authority, minor..." | no grant: own right (subject, participant or relationship check) | - | - |
| `lms-video-provider.recording.publish` | 72:45 "As a host teacher and data protection lead I want to recording to require separate lawful-purpose and participant-notice authority, minor..." | named grant | REQUIRED | - |

### communication (COMM_CAPABILITY_GRANTS / VOICE_CAPABILITY_GRANTS)

| Capability | Spec sentence (feature:line) | Proposal | MFA | Not with |
| --- | --- | --- | --- | --- |
| `communication.message.send` | 09:48 "As a sender and recipient I want an authorized communication to be dispatched through one admitted channel per recipient, with consent, p..." | named grant, plus the module assignment or relationship check | NONE | - |
| `communication.block` | 09:18 "As a message participant I want to block an interaction under the safeguarding policy and to report a message or conversation for abuse, ..." | no grant: own right (subject, participant or relationship check) | - | - |
| `communication.report` | 09:18 "As a message participant I want to block an interaction under the safeguarding policy and to report a message or conversation for abuse, ..." | no grant: own right (subject, participant or relationship check) | - | - |
| `communication.preference.set` | 09:18 "As a message participant I want to block an interaction under the safeguarding policy and to report a message or conversation for abuse, ..." | no grant: own right (subject, participant or relationship check) | - | - |
| `communication.broadcast.send` | the specs name no holder | no holder: refused | - | - |
| `communication.outbox.enqueue` | the specs name no holder | no holder: refused | - | - |
| `communication.outbox.read` | the specs name no holder | no holder: refused | - | - |
| `communication.dispatch` | 09:215 "/ POST / /communication/dispatches / DispatchDto {message_ref, audience_ref, channels[], intent_id} / 202 {operation_refs[]} / communicat..." | named grant, plus the module assignment or relationship check | REQUIRED | - |
| `communication.evidence.read` | the specs name no holder | no holder: refused | - | - |
| `communication.moderation.view` | 09:28 "As a moderation team member (triage, decider, restrictor, appeal reviewer, restorer) I want each step of moderation (triage, decision, re..." | named grant | NONE | - |
| `communication.moderation.triage` | 09:28 "As a moderation team member (triage, decider, restrictor, appeal reviewer, restorer) I want each step of moderation (triage, decision, re..." | named grant | NONE | - |
| `communication.moderation.decide` | 09:28 "As a moderation team member (triage, decider, restrictor, appeal reviewer, restorer) I want each step of moderation (triage, decision, re..." | named grant | REQUIRED | `communication.moderation.appeal.resolve` |
| `communication.moderation.appeal.resolve` | 09:28 "As a moderation team member (triage, decider, restrictor, appeal reviewer, restorer) I want each step of moderation (triage, decision, re..." | named grant | REQUIRED | `communication.moderation.decide` |
| `communication.moderation.restrict` | 09:28 "As a moderation team member (triage, decider, restrictor, appeal reviewer, restorer) I want each step of moderation (triage, decision, re..." | named grant | REQUIRED | `communication.moderation.appeal.resolve` |
| `communication.moderation.restore` | 09:28 "As a moderation team member (triage, decider, restrictor, appeal reviewer, restorer) I want each step of moderation (triage, decision, re..." | named grant | REQUIRED | `communication.moderation.decide` |
| `communication.emergency.initiate` | 09:38 "As an authorized incident actor I want to initiate, escalate, acknowledge, cancel and close an emergency communication with named authori..." | named grant | REQUIRED | `communication.emergency.confirm` |
| `communication.emergency.confirm` | 09:38 "As an authorized incident actor I want to initiate, escalate, acknowledge, cancel and close an emergency communication with named authori..." | named grant | REQUIRED | `communication.emergency.initiate` |
| `communication.emergency.exception` | 09:38 "As an authorized incident actor I want to initiate, escalate, acknowledge, cancel and close an emergency communication with named authori..." | named grant | REQUIRED | - |
| `communication.emergency.escalate` | 09:38 "As an authorized incident actor I want to initiate, escalate, acknowledge, cancel and close an emergency communication with named authori..." | named grant | REQUIRED | - |
| `communication.emergency.cancel` | 09:38 "As an authorized incident actor I want to initiate, escalate, acknowledge, cancel and close an emergency communication with named authori..." | named grant | REQUIRED | - |
| `communication.emergency.close` | 09:38 "As an authorized incident actor I want to initiate, escalate, acknowledge, cancel and close an emergency communication with named authori..." | named grant | REQUIRED | - |
| `communication.voice.call` | the specs name no holder | no holder: refused | - | - |
| `communication.voice.record` | the specs name no holder | no holder: refused | - | - |

### locale-policy (school routes (CONTROL_PLANE_AUTHORITY is the operator binding))

| Capability | Spec sentence (feature:line) | Proposal | MFA | Not with |
| --- | --- | --- | --- | --- |
| `academic.level.read` | 24:170 "/---/---/---/---/---/" | named grant | NONE | - |
| `academic.level.write` | 24:169 "/ Operation / Method and path (proposed) / Purpose / Authorization predicate / Idempotency /" | named grant | NONE | - |
| `academic.subject.read` | 24:171 "/ Create / supersede level structure / POST /academic/level-structures, POST /academic/level-structures/:id/supersede / Effective-dated v..." | named grant | NONE | - |
| `academic.subject.write` | 24:171 "/ Create / supersede level structure / POST /academic/level-structures, POST /academic/level-structures/:id/supersede / Effective-dated v..." | named grant | NONE | - |
| `locale.policy.read` | the specs name no holder | no holder: refused | - | - |
| `privacy.case.read` | 24:38 "As a data subject, authorized guardian or school privacy contact I want to submit a rights request that opens or reconciles exactly one c..." | refused until ruled one by one: may reach beyond one school | - | - |
| `privacy.erasure.approve` | 24:173 "/ Create / supersede / archive subject / POST /academic/subjects, POST /academic/subjects/:id/supersede, POST /academic/subjects/:id/arch..." | refused until ruled one by one: may reach beyond one school | - | - |
| `privacy.erasure.execute` | 24:173 "/ Create / supersede / archive subject / POST /academic/subjects, POST /academic/subjects/:id/supersede, POST /academic/subjects/:id/arch..." | refused until ruled one by one: may reach beyond one school | - | - |
| `privacy.hold.write` | 24:38 "As a data subject, authorized guardian or school privacy contact I want to submit a rights request that opens or reconciles exactly one c..." | refused until ruled one by one: may reach beyond one school | - | - |
| `safeguarding.transport_location.read` | 24:58 "As a safeguarding lead I want to keep transport/location, counselling and conduct data in separate domains with their own authority and e..." | named grant | REQUIRED | - |
| `safeguarding.counselling.read` | 24:58 "As a safeguarding lead I want to keep transport/location, counselling and conduct data in separate domains with their own authority and e..." | named grant | REQUIRED | - |
| `safeguarding.conduct.read` | 24:58 "As a safeguarding lead I want to keep transport/location, counselling and conduct data in separate domains with their own authority and e..." | named grant | REQUIRED | - |
| `safeguarding.health.read` | 24:58 "As a safeguarding lead I want to keep transport/location, counselling and conduct data in separate domains with their own authority and e..." | named grant | REQUIRED | - |
| `safeguarding.boarding.read` | 24:58 "As a safeguarding lead I want to keep transport/location, counselling and conduct data in separate domains with their own authority and e..." | named grant | REQUIRED | - |

### department-policy (DEPARTMENT_CAPABILITY_GRANTS)

| Capability | Spec sentence (feature:line) | Proposal | MFA | Not with |
| --- | --- | --- | --- | --- |
| `department.read` | 13:113 "/ GET / /departments / page cap 100; school-scope predicate / department.read at the caller's leaf scope / 401, 403 capability missing, 4..." | named grant | NONE | - |
| `department.manage` | 13:115 "/ POST / /departments, /departments/bulk / FK checks stay; capability instead of class-level role list / department.manage at leaf scope ..." | named grant | NONE | - |

### institution-model-rules (INSTITUTION_RULES_CAPABILITY_GRANTS)

| Capability | Spec sentence (feature:line) | Proposal | MFA | Not with |
| --- | --- | --- | --- | --- |
| `tvet.accreditor_vocabulary.read` | the specs name no holder | no holder: refused | - | - |
| `tvet.accreditor_vocabulary.version` | the specs name no holder | no holder: refused | - | - |
| `tvet.regulator_authority.read` | the specs name no holder | no holder: refused | - | - |
| `tvet.regulator_authority.version` | the specs name no holder | no holder: refused | - | - |
| `tvet.certification_rule.read` | 91:28 "As a curriculum editor I want to record required and observed theory/practical hours or outcome evidence with exact units and source vers..." | named grant | REQUIRED | - |
| `tvet.certification_rule.version` | 91:28 "As a curriculum editor I want to record required and observed theory/practical hours or outcome evidence with exact units and source vers..." | named grant | REQUIRED | - |
| `university.curriculum_rule.read` | 91:28 "As a curriculum editor I want to record required and observed theory/practical hours or outcome evidence with exact units and source vers..." | named grant | REQUIRED | - |
| `university.curriculum_rule.version` | 91:28 "As a curriculum editor I want to record required and observed theory/practical hours or outcome evidence with exact units and source vers..." | named grant | REQUIRED | - |
| `tvet.certification_decision.record` | 91:78 "As a authorized award authority I want to award eligibility evaluated from the approved programme/accreditor rule and an award recorded o..." | named grant | REQUIRED | - |

### academic-structure (TERTIARY_CAPABILITY_GRANTS)

| Capability | Spec sentence (feature:line) | Proposal | MFA | Not with |
| --- | --- | --- | --- | --- |
| `academic_structure.policy.publish` | 02:18 "As a school administrator or principal I want to publish one grading and assessment rule version (scale, weights, rounding, status semant..." | named grant | REQUIRED | - |
| `academic_structure.policy.supersede` | 02:18 "As a school administrator or principal I want to publish one grading and assessment rule version (scale, weights, rounding, status semant..." | named grant | REQUIRED | - |
| `academic_structure.policy.read` | 02:18 "As a school administrator or principal I want to publish one grading and assessment rule version (scale, weights, rounding, status semant..." | named grant | REQUIRED | - |
| `academic_structure.definition.define` | 02:27 "As a teacher or head of department with the assessment-definition capability I want to define an assessment bound to my school's subject,..." | named grant, plus the module assignment or relationship check | NONE | - |
| `academic_structure.definition.change` | 02:27 "As a teacher or head of department with the assessment-definition capability I want to define an assessment bound to my school's subject,..." | named grant, plus the module assignment or relationship check | NONE | - |
| `academic_structure.definition.read` | 02:27 "As a teacher or head of department with the assessment-definition capability I want to define an assessment bound to my school's subject,..." | named grant, plus the module assignment or relationship check | NONE | - |
| `academic_structure.definition.preview` | 02:27 "As a teacher or head of department with the assessment-definition capability I want to define an assessment bound to my school's subject,..." | named grant, plus the module assignment or relationship check | NONE | - |
| `academic.assessment_policy.publish` | 02:18 "As a school administrator or principal I want to publish one grading and assessment rule version (scale, weights, rounding, status semant..." | named grant | REQUIRED | - |
| `academic.assessment_policy.supersede` | 02:18 "As a school administrator or principal I want to publish one grading and assessment rule version (scale, weights, rounding, status semant..." | named grant | REQUIRED | - |
| `academic.assessment_policy.list` | 02:18 "As a school administrator or principal I want to publish one grading and assessment rule version (scale, weights, rounding, status semant..." | named grant | REQUIRED | - |
| `academic.assessment_policy.get` | 02:18 "As a school administrator or principal I want to publish one grading and assessment rule version (scale, weights, rounding, status semant..." | named grant | REQUIRED | - |
| `academic.assessment_definition.define` | 02:27 "As a teacher or head of department with the assessment-definition capability I want to define an assessment bound to my school's subject,..." | named grant, plus the module assignment or relationship check | NONE | - |
| `academic.assessment_definition.change` | 02:27 "As a teacher or head of department with the assessment-definition capability I want to define an assessment bound to my school's subject,..." | named grant, plus the module assignment or relationship check | NONE | - |
| `academic.assessment_definition.list` | 02:27 "As a teacher or head of department with the assessment-definition capability I want to define an assessment bound to my school's subject,..." | named grant, plus the module assignment or relationship check | NONE | - |
| `academic.assessment_definition.versions` | 02:27 "As a teacher or head of department with the assessment-definition capability I want to define an assessment bound to my school's subject,..." | named grant, plus the module assignment or relationship check | NONE | - |
| `academic.assessment_definition.preview` | 02:27 "As a teacher or head of department with the assessment-definition capability I want to define an assessment bound to my school's subject,..." | named grant, plus the module assignment or relationship check | NONE | - |
| `academic.assessment_assignment.list_mine` | 02:27 "As a teacher or head of department with the assessment-definition capability I want to define an assessment bound to my school's subject,..." | no grant: own right (subject, participant or relationship check) | - | - |
| `academic.assessment_assignment.list_holders` | 02:18 "As a school administrator or principal I want to publish one grading and assessment rule version (scale, weights, rounding, status semant..." | named grant | NONE | - |
| `academic.assessment_assignment.list_school` | 02:18 "As a school administrator or principal I want to publish one grading and assessment rule version (scale, weights, rounding, status semant..." | named grant | NONE | - |

### institution-model-tertiary (TERTIARY_CAPABILITY_GRANTS)

| Capability | Spec sentence (feature:line) | Proposal | MFA | Not with |
| --- | --- | --- | --- | --- |
| `tertiary.structure.faculty_version.create` | 62:78 "As a authorized academic-structure editor I want to create immutable draft faculty and department versions inside one school leaf, and a ..." | named grant | REQUIRED | - |
| `tertiary.structure.faculty_version.publish` | 62:78 "As a authorized academic-structure editor I want to create immutable draft faculty and department versions inside one school leaf, and a ..." | named grant | REQUIRED | - |
| `tertiary.structure.faculty_version.read` | 62:78 "As a authorized academic-structure editor I want to create immutable draft faculty and department versions inside one school leaf, and a ..." | named grant | REQUIRED | - |
| `tertiary.structure.department_version.create` | 62:78 "As a authorized academic-structure editor I want to create immutable draft faculty and department versions inside one school leaf, and a ..." | named grant | REQUIRED | - |
| `tertiary.structure.department_version.publish` | 62:78 "As a authorized academic-structure editor I want to create immutable draft faculty and department versions inside one school leaf, and a ..." | named grant | REQUIRED | - |
| `tertiary.structure.department_version.read` | 62:78 "As a authorized academic-structure editor I want to create immutable draft faculty and department versions inside one school leaf, and a ..." | named grant | REQUIRED | - |
| `tertiary.office.appointment.record` | 62:88 "As a registrar issuing an appointment and a learner or advisor preparing a registration case I want to record an effective-dated academic..." | named grant | REQUIRED | - |
| `tertiary.office.appointment.end` | 62:88 "As a registrar issuing an appointment and a learner or advisor preparing a registration case I want to record an effective-dated academic..." | named grant | REQUIRED | - |
| `tertiary.office.appointment.read` | 62:88 "As a registrar issuing an appointment and a learner or advisor preparing a registration case I want to record an effective-dated academic..." | named grant | REQUIRED | - |
| `tertiary.registration_preparation.case.create` | 62:88 "As a registrar issuing an appointment and a learner or advisor preparing a registration case I want to record an effective-dated academic..." | named grant | NONE | - |
| `tertiary.registration_preparation.evidence.bind` | 62:88 "As a registrar issuing an appointment and a learner or advisor preparing a registration case I want to record an effective-dated academic..." | named grant | NONE | - |
| `tertiary.registration_preparation.readiness.read` | 62:88 "As a registrar issuing an appointment and a learner or advisor preparing a registration case I want to record an effective-dated academic..." | named grant | NONE | - |

### tertiary-admission-progression (TertiaryCapabilityGrants)

| Capability | Spec sentence (feature:line) | Proposal | MFA | Not with |
| --- | --- | --- | --- | --- |
| `tertiary.policy.publish` | 84:18 "As a registrar configuring a tertiary profile I want to admission, enrolment, progression, registration and examination to remain separat..." | named grant | REQUIRED | - |
| `tertiary.programme.publish` | 84:18 "As a registrar configuring a tertiary profile I want to admission, enrolment, progression, registration and examination to remain separat..." | named grant | REQUIRED | - |
| `tertiary.programme.inquiry` | 84:45 "As a prospective applicant I want to to read only currently published programme offerings for my audience with minimum disclosure" | no grant: own right (subject, participant or relationship check) | - | - |
| `tertiary.application.submit` | 84:45 "As a prospective applicant I want to to read only currently published programme offerings for my audience with minimum disclosure" | no grant: own right (subject, participant or relationship check) | - | - |
| `tertiary.application.review` | 84:27 "As a admissions reviewer I want to to decide on the exact published criteria and permitted qualification evidence with a reasoned offer, ..." | named grant | NONE | - |
| `tertiary.offer.respond` | 84:45 "As a prospective applicant I want to to read only currently published programme offerings for my audience with minimum disclosure" | no grant: own right (subject, participant or relationship check) | - | - |
| `tertiary.equivalency.evaluate` | 84:36 "As a credential evaluator I want to a versioned reasoned equivalency decision from exact credential provenance and programme criteria" | named grant | REQUIRED | - |
| `tertiary.waitlist.manage` | 84:54 "As a admissions officer I want to at most one current time-bound offer when a place is released" | named grant | NONE | - |
| `tertiary.enrolment.create` | 84:63 "As a registrar I want to an admission number allocated atomically after enrolment commits, in the school-scoped versioned format" | named grant | REQUIRED | - |
| `tertiary.progression.decide` | 84:72 "As a progression committee member I want to standing decisions to follow the approved rule and evidence with a support interval, notice a..." | named grant | REQUIRED | - |
| `tertiary.progression.discontinue` | 84:72 "As a progression committee member I want to standing decisions to follow the approved rule and evidence with a support interval, notice a..." | named grant | REQUIRED | - |
| `tertiary.deferral.decide` | 84:81 "As a learner or deferral decision-maker I want to a deferral request to be decided by an authorised conflict-checked actor with reason, i..." | named grant | REQUIRED | - |
| `tertiary.deferral.reason.read` | the specs name no holder | no holder: refused | - | - |
| `tertiary.learner.status.read` | the specs name no holder | no holder: refused | - | - |
| `tertiary.clearance.record` | 84:90 "As a registrar I want to administrative clearance, lawful restrictions, award classification, rounding and repeat treatment to be version..." | named grant | REQUIRED | - |
| `tertiary.clearance.restrict` | 84:90 "As a registrar I want to administrative clearance, lawful restrictions, award classification, rounding and repeat treatment to be version..." | named grant | REQUIRED | - |
| `tertiary.award.classify` | 84:90 "As a registrar I want to administrative clearance, lawful restrictions, award classification, rounding and repeat treatment to be version..." | named grant | REQUIRED | - |
| `tertiary.award.record` | 84:90 "As a registrar I want to administrative clearance, lawful restrictions, award classification, rounding and repeat treatment to be version..." | named grant | REQUIRED | - |
| `tertiary.ceremony.manage` | 84:99 "As a registrar and graduate I want to graduation recorded without implying ceremony attendance, certificate issue or an alumni invitation..." | named grant | REQUIRED | - |
| `tertiary.ceremony.attendance.record` | 84:99 "As a registrar and graduate I want to graduation recorded without implying ceremony attendance, certificate issue or an alumni invitation..." | named grant | REQUIRED | - |
| `tertiary.certificate.issue` | 84:99 "As a registrar and graduate I want to graduation recorded without implying ceremony attendance, certificate issue or an alumni invitation..." | named grant | REQUIRED | - |
| `tertiary.alumni.invite` | 84:99 "As a registrar and graduate I want to graduation recorded without implying ceremony attendance, certificate issue or an alumni invitation..." | named grant | REQUIRED | - |

### tertiary-offering (TertiaryCapabilityGrants)

| Capability | Spec sentence (feature:line) | Proposal | MFA | Not with |
| --- | --- | --- | --- | --- |
| `CURRICULUM_EDIT` | 88:90 "As a curriculum editor and publisher I want to programme and course versions authored without circular dependency, then published as one ..." | named grant | REQUIRED | - |
| `TERTIARY_OFFERING_CREATE` | 88:81 "As a academic coordinator I want to to publish an offering from exact catalogue, programme and period versions, assign lecturers under wo..." | named grant | REQUIRED | - |
| `TERTIARY_WORKLOAD_ASSIGN` | 88:81 "As a academic coordinator I want to to publish an offering from exact catalogue, programme and period versions, assign lecturers under wo..." | named grant | REQUIRED | - |
| `TERTIARY_WORKLOAD_OVERRIDE` | 88:81 "As a academic coordinator I want to to publish an offering from exact catalogue, programme and period versions, assign lecturers under wo..." | named grant | REQUIRED | - |
| `TERTIARY_WORKLOAD_VIEW` | 88:81 "As a academic coordinator I want to to publish an offering from exact catalogue, programme and period versions, assign lecturers under wo..." | named grant | NONE | - |
| `TERTIARY_SECTION_PLACE` | 88:81 "As a academic coordinator I want to to publish an offering from exact catalogue, programme and period versions, assign lecturers under wo..." | named grant | NONE | - |
| `TERTIARY_BROWSE_DELEGATE` | the specs name no holder | no holder: refused | - | - |
| `TERTIARY_DRAFT_DELEGATE` | the specs name no holder | no holder: refused | - | - |
| `TERTIARY_PREREQUISITE_EVALUATE` | 88:45 "As a learner or advisor I want to prerequisite decisions to record the exact rule and evidence and to show a safe unmet-rule or appeal ou..." | named grant | NONE | - |
| `TERTIARY_WAITLIST_MANAGE` | 88:72 "As a registrar I want to at most one time-bound offer per released seat under the explicit fairness, expiry and appeal policy" | named grant | NONE | - |
| `TERTIARY_LATE_PERMISSION_APPROVE` | 88:63 "As a learner or registrar I want to each transition to be idempotent, bound to its window and authority, and to revalidate capacity, load..." | named grant | REQUIRED | - |

### university-exam (ExamCapabilityGrants)

| Capability | Spec sentence (feature:line) | Proposal | MFA | Not with |
| --- | --- | --- | --- | --- |
| `EXAM_PERIOD_ADMINISTER` | 87:27 "As a exam officer I want to to publish exam-period intervals and lifecycle with explicit inclusive or exclusive registration boundaries i..." | named grant | REQUIRED | - |
| `EXAM_CONFIG_ADMINISTER` | 87:27 "As a exam officer I want to to publish exam-period intervals and lifecycle with explicit inclusive or exclusive registration boundaries i..." | named grant | REQUIRED | - |
| `EXAM_SCHEDULE_PUBLISH` | 87:45 "As a timetabler I want to each exam bound to its exact offering, school-local interval, component identity and a venue admitted by curren..." | named grant | REQUIRED | - |
| `EXAM_SEAT_RESERVE` | 87:54 "As a exam officer I want to per-candidate seat reservations and invigilator assignments to be versioned with acceptance, replacement and ..." | named grant | NONE | - |
| `EXAM_ATTENDANCE_RECORD` | 87:81 "As a exam officer and invigilator I want to restrictions to be explicit, noticed and appealable, plans to be human-published, and invigil..." | named grant, plus the module assignment or relationship check | NONE | - |
| `EXAM_SEAT_PLAN_PUBLISH` | 87:81 "As a exam officer and invigilator I want to restrictions to be explicit, noticed and appealable, plans to be human-published, and invigil..." | named grant | REQUIRED | - |
| `EXAM_INVIGILATOR_ADMINISTER` | 87:54 "As a exam officer I want to per-candidate seat reservations and invigilator assignments to be versioned with acceptance, replacement and ..." | named grant | NONE | - |
| `EXAM_REGISTRATION_DECIDE` | 87:36 "As a learner or exam officer I want to registration decisions to be separate from payment, clinical accommodation, sitting attendance, sc..." | named grant | REQUIRED | - |
| `EXAM_ACCOMMODATION_DECIDE` | 87:72 "As a learner I want to to confirm my exact published exams, request special arrangements and receive my card or admission slip only for m..." | named grant | REQUIRED | - |
| `EXAM_ELIGIBILITY_DECIDE` | 87:36 "As a learner or exam officer I want to registration decisions to be separate from payment, clinical accommodation, sitting attendance, sc..." | named grant | REQUIRED | - |
| `EXAM_INTEGRITY_DECIDE` | 87:81 "As a exam officer and invigilator I want to restrictions to be explicit, noticed and appealable, plans to be human-published, and invigil..." | named grant | REQUIRED | - |
| `EXAM_RESULT_RECORD` | 87:99 "As a grader and board I want to pseudonymous versioned marks, conflict-checked moderation and immutable publication" | named grant, plus the module assignment or relationship check | REQUIRED | `EXAM_RESULT_MODERATE` |
| `EXAM_RESULT_MODERATE` | 87:99 "As a grader and board I want to pseudonymous versioned marks, conflict-checked moderation and immutable publication" | named grant | REQUIRED | `EXAM_RESULT_RECORD` |
| `EXAM_RESULT_PUBLISH` | 87:63 "As a exam officer I want to publication to be an immutable atomic version with delivery tracked separately" | named grant | REQUIRED | `EXAM_RESULT_RECORD` |

### tvet-placement (PlacementGrantSource)

| Capability | Spec sentence (feature:line) | Proposal | MFA | Not with |
| --- | --- | --- | --- | --- |
| `placement.supervisor.assign` | 92:18 "As a TVET placement coordinator (institution) I want to propose a placement and see exactly which site or plan evidence is missing (lawfu..." | named grant | NONE | - |
| `placement.dispute.adjudicate` | 92:28 "As a authorized approver (configured authority, not the proposer) I want to record one reasoned approval bound to the exact base version ..." | named grant | REQUIRED | - |
| `placement.assessment.schema.publish` | 92:58 "As a industry supervisor and institution assessor I want to record placement assessments in the schema the accreditor approved, with the ..." | named grant | REQUIRED | - |
| `placement.assessment.record` | 92:58 "As a industry supervisor and institution assessor I want to record placement assessments in the schema the accreditor approved, with the ..." | named grant, plus the module assignment or relationship check | NONE | - |
| `placement.outcome.record` | 92:68 "As a authorized outcome authority I want to record completion, incomplete, suspended or terminated with reason and evidence; never infer ..." | named grant | REQUIRED | - |
| `placement.result.publish` | 92:68 "As a authorized outcome authority I want to record completion, incomplete, suspended or terminated with reason and evidence; never infer ..." | named grant | REQUIRED | - |
| `placement.result.appeal.open` | 92:68 "As a authorized outcome authority I want to record completion, incomplete, suspended or terminated with reason and evidence; never infer ..." | no grant: own right (subject, participant or relationship check) | - | - |
| `placement.result.appeal.resolve` | 92:28 "As a authorized approver (configured authority, not the proposer) I want to record one reasoned approval bound to the exact base version ..." | named grant | REQUIRED | `placement.result.publish` |
| `placement.case.open` | 92:18 "As a TVET placement coordinator (institution) I want to propose a placement and see exactly which site or plan evidence is missing (lawfu..." | named grant | NONE | - |
| `placement.case.route` | 92:18 "As a TVET placement coordinator (institution) I want to propose a placement and see exactly which site or plan evidence is missing (lawfu..." | named grant | NONE | - |
| `placement.case.read` | 92:18 "As a TVET placement coordinator (institution) I want to propose a placement and see exactly which site or plan evidence is missing (lawfu..." | named grant | NONE | - |
| `placement.log.offline_accept` | 92:78 "As a learner on a phone with poor connectivity and supervisors I want to author bounded log entries offline with stable identity and prov..." | named grant, plus the module assignment or relationship check | NONE | - |
| `placement.evidence.read` | the specs name no holder | no holder: refused | - | - |
| `placement.outcome.read` | the specs name no holder | no holder: refused | - | - |
| `placement.result.appeal.read` | the specs name no holder | no holder: refused | - | - |

### ux-journeys (UX_JOURNEYS_CAPABILITY_GRANTS)

| Capability | Spec sentence (feature:line) | Proposal | MFA | Not with |
| --- | --- | --- | --- | --- |
| `support.handoff.create` | 41:54 "As a platform operator and school administrator I want to portal setup/report workflows and native daily operations to appear only when t..." | named grant | NONE | - |
| `support.handoff.read` | 41:54 "As a platform operator and school administrator I want to portal setup/report workflows and native daily operations to appear only when t..." | named grant | NONE | - |
| `support.handoff.reconcile` | 41:54 "As a platform operator and school administrator I want to portal setup/report workflows and native daily operations to appear only when t..." | named grant | NONE | - |

### durable-process-files-use (FILES_USE_GRANT_SOURCE)

| Capability | Spec sentence (feature:line) | Proposal | MFA | Not with |
| --- | --- | --- | --- | --- |
| `file.attach` | 54:27 "As a school administrator who attaches files I want to the exact verified bytes to be promoted to an immutable destination the staging ca..." | named grant, plus the module assignment or relationship check | NONE | - |
| `file.read` | 15:38 "As an authorized staff member (when files are enabled) I want to reserve one bounded transfer for my purpose, transfer bytes only to the ..." | no grant: own right (subject, participant or relationship check) | - | - |
| `file.cleanup` | the specs name no holder | no holder: refused | - | - |

### tenancy-lifecycle (RETAINED_PATH_GRANTS / CUSTODY_EXCEPTION_GRANTS / owner and operator)

| Capability | Spec sentence (feature:line) | Proposal | MFA | Not with |
| --- | --- | --- | --- | --- |
| `tenant.restrict` | feature 30 FR-043 as amended (not yet on dev); feature 36 for the SaaS rows | no school grant: platform operator authority only | - | - |
| `tenant.restrict.lift` | feature 30 FR-043 as amended (not yet on dev); feature 36 for the SaaS rows | no school grant: platform operator authority only | - | - |
| `saas.activate` | feature 30 FR-043 as amended (not yet on dev); feature 36 for the SaaS rows | no school grant: platform operator authority only | - | - |
| `saas.catalog.manage` | feature 30 FR-043 as amended (not yet on dev); feature 36 for the SaaS rows | no school grant: platform operator authority only | - | - |
| `saas.catalog.approve` | feature 30 FR-043 as amended (not yet on dev); feature 36 for the SaaS rows | no school grant: platform operator authority only | - | - |
| `saas.trial.start` | feature 30 FR-043 as amended (not yet on dev); feature 36 for the SaaS rows | no school grant: platform operator authority only | - | - |
| `school.rename` | feature 30 FR-042 and FR-070 (not yet on dev) | no grant: tenant owner record (FR-070) only | - | - |
| `revocation.retained.reconciliation` | the specs name no holder | no holder: refused | - | - |
| `revocation.retained.containment` | the specs name no holder | no holder: refused | - | - |
| `revocation.retained.dispute_correction` | the specs name no holder | no holder: refused | - | - |
| `revocation.retained.safety` | the specs name no holder | no holder: refused | - | - |
| `revocation.retained.legal_rights` | the specs name no holder | no holder: refused | - | - |
| `revocation.retained.recovery` | the specs name no holder | no holder: refused | - | - |
| `revocation.custody.export` | the specs name no holder | no holder: refused | - | - |
| `revocation.custody.purge` | the specs name no holder | no holder: refused | - | - |
| `saas.suspend` | feature 30 FR-043 as amended (not yet on dev); feature 36 for the SaaS rows | no school grant: platform operator authority only | - | - |
| `tenant.cancel` | feature 30 FR-042 and FR-070 (not yet on dev) | no grant: tenant owner record (FR-070) only | - | - |
| `tenant.lifecycle.read` | feature 30 FR-042 and FR-070 (not yet on dev) | no grant: tenant owner record (FR-070) only | - | - |
| `school.move` | feature 30 FR-042 and FR-070 (not yet on dev) | no grant: tenant owner record (FR-070) only | - | - |
| `staff.school.transfer` | feature 30 FR-042 and FR-070 (not yet on dev) | no grant: tenant owner record (FR-070) only | - | - |
| `school.create` | feature 30 FR-042 and FR-070 (not yet on dev) | no grant: tenant owner record (FR-070) only | - | - |
| `school.archive` | feature 30 FR-042 and FR-070 (not yet on dev) | no grant: tenant owner record (FR-070) only | - | - |
| `tenant.slug.claim` | feature 30 FR-042 and FR-070 (not yet on dev) | no grant: tenant owner record (FR-070) only | - | - |
| `tenant.domain.claim` | feature 30 FR-042 and FR-070 (not yet on dev) | no grant: tenant owner record (FR-070) only | - | - |
| `tenant.delete` | feature 30 FR-042 and FR-070 (not yet on dev) | no grant: tenant owner record (FR-070) only | - | - |

### cohort-profiles (CohortProfileLifecycleAuthority and the operator items)

| Capability | Spec sentence (feature:line) | Proposal | MFA | Not with |
| --- | --- | --- | --- | --- |
| `profile.claims.read` | feature 30 FR-043 as amended (not yet on dev); feature 36 for the SaaS rows | no school grant: platform operator authority only | - | - |
| `profile.claims.check` | feature 30 FR-043 as amended (not yet on dev); feature 36 for the SaaS rows | no school grant: platform operator authority only | - | - |
| `profile.budget.record` | feature 30 FR-043 as amended (not yet on dev); feature 36 for the SaaS rows | no school grant: platform operator authority only | - | - |
| `profile.locale.admit` | feature 30 FR-043 as amended (not yet on dev); feature 36 for the SaaS rows | no school grant: platform operator authority only | - | - |
| `ops.signal_inventory.approve` | feature 30 FR-043 as amended (not yet on dev); feature 36 for the SaaS rows | no school grant: platform operator authority only | - | - |
| `ops.signal.read` | feature 30 FR-043 as amended (not yet on dev); feature 36 for the SaaS rows | no school grant: platform operator authority only | - | - |
| `release.manifest.admit` | feature 30 FR-043 as amended (not yet on dev); feature 36 for the SaaS rows | no school grant: platform operator authority only | - | - |
| `release.manifest.transition` | feature 30 FR-043 as amended (not yet on dev); feature 36 for the SaaS rows | no school grant: platform operator authority only | - | - |
| `release.manifest.read` | feature 30 FR-043 as amended (not yet on dev); feature 36 for the SaaS rows | no school grant: platform operator authority only | - | - |
| `release.cohort.read` | feature 30 FR-043 as amended (not yet on dev); feature 36 for the SaaS rows | no school grant: platform operator authority only | - | - |

### finance-governance (finance governance routes, unmerged (J175, J196))

| Capability | Spec sentence (feature:line) | Proposal | MFA | Not with |
| --- | --- | --- | --- | --- |
| `finance.governance.fund_policy.draft` | the specs name no holder | refused until ruled one by one: may reach beyond one school | - | - |
| `finance.governance.fund_policy.publish` | the specs name no holder | refused until ruled one by one: may reach beyond one school | - | - |
| `finance.governance.provider_policy.draft` | the specs name no holder | refused until ruled one by one: may reach beyond one school | - | - |
| `finance.governance.provider_policy.publish` | the specs name no holder | refused until ruled one by one: may reach beyond one school | - | - |
| `finance.governance.fund.draft` | the specs name no holder | refused until ruled one by one: may reach beyond one school | - | - |
| `finance.governance.fund.publish` | the specs name no holder | refused until ruled one by one: may reach beyond one school | - | - |
| `finance.governance.provider.draft` | the specs name no holder | refused until ruled one by one: may reach beyond one school | - | - |
| `finance.governance.provider.publish` | the specs name no holder | refused until ruled one by one: may reach beyond one school | - | - |

### addendum-class-c (the class C sources where the spec names no holder)

| Capability | Spec sentence (feature:line) | Proposal | MFA | Not with |
| --- | --- | --- | --- | --- |
| `tertiary.office.policy.record` | 62:120 "- FR-018 (BP-TERTIARY-UNIT-APPOINT-001): An academic-office appointment MUST be one effective-dated, versioned fact bound to an exact pub..." | named grant | REQUIRED | - |
| `alumni.identity.bind` | no spec line on dev names a holder: feature 30 FR-088 (PROVISIONAL) | deferred, refused: a grant alone unblocks nothing, or no route asks the id | - | - |
| `clinical.billing_catalogue.configure` | 07:109 "- FR-008 (BP-HEALTH-BILLING-001): The platform MUST create an authorized financial obligation from a clinical service without exposing di..." | named grant | REQUIRED | - |
| `clinical.billing_payer.record` | 07:109 "- FR-008 (BP-HEALTH-BILLING-001): The platform MUST create an authorized financial obligation from a clinical service without exposing di..." | named grant | REQUIRED | - |
| `clinical.read_purpose.configure` | 07:171 "/ Read scope / Clinical content (diagnosis, treatment, medication reason, screening values, free text) is readable only by principals hol..." | deferred, refused: a grant alone unblocks nothing, or no route asks the id | - | - |
| `security.duty_rule.draft` | no spec line on dev names a holder: feature 30 FR-088 (PROVISIONAL) | deferred, refused: a grant alone unblocks nothing, or no route asks the id | - | - |
| `activity.certificate.draft` | no spec line on dev names a holder: feature 30 FR-088 (PROVISIONAL) | deferred, refused: a grant alone unblocks nothing, or no route asks the id | - | - |
| `lms.quiz.accommodation.record` | 70:69 "- Accommodation extension granted mid-attempt: recorded as an accommodation record with actor and reason; the deadline moves only by that..." | named grant | REQUIRED | `school.named_approver.quiz.accommodation` |
| `lms.quiz.offline_source.configure` | no spec line on dev names a holder: feature 30 FR-088 (PROVISIONAL) | deferred, refused: a grant alone unblocks nothing, or no route asks the id | - | - |
| `clinical.medication_policy.configure` | 07:173 "/ Delegation ceiling / Prescriber and administering roles are configured by the school's clinical authority policy; a delegator cannot gr..." | deferred, refused: a grant alone unblocks nothing, or no route asks the id | - | - |
| `developmental_milestone.definition.draft` | no spec line on dev names a holder: feature 30 FR-088 (PROVISIONAL) | deferred, refused: a grant alone unblocks nothing, or no route asks the id | - | - |
| `placement.appeal_policy.configure` | 92:135 "- The accreditor/programme rule versions (placement required or not, plan structure, minimum evidence, frequency, assessor roles and sche..." | deferred, refused: a grant alone unblocks nothing, or no route asks the id | - | - |
| `tertiary.registration.prepare` | 62:121 "- FR-019 (BP-PROFESSIONAL-REGISTRATION-PREPARE-001): A professional-registration preparation case MUST be versioned under the exact selec..." | named grant | NONE | - |
| `clinical.screening_protocol.approve` | 07:105 "- FR-006 (BP-HEALTH-SCREENING-001): The platform MUST record a consented screening observation under a named approved clinical protocol. ..." | deferred, refused: a grant alone unblocks nothing, or no route asks the id | - | - |
| `staff_subject_assignment.draft` | no spec line on dev names a holder: feature 30 FR-088 (PROVISIONAL) | deferred, refused: a grant alone unblocks nothing, or no route asks the id | - | - |
| `tertiary.registration.fee_policy.configure` | no spec line on dev names a holder: feature 30 FR-088 (PROVISIONAL) | deferred, refused: a grant alone unblocks nothing, or no route asks the id | - | - |
| `employment.work_calendar.configure` | no spec line on dev names a holder: feature 30 FR-088 (PROVISIONAL) | deferred, refused: a grant alone unblocks nothing, or no route asks the id | - | - |

### addendum-clinical (clinical encounter and read ports)

| Capability | Spec sentence (feature:line) | Proposal | MFA | Not with |
| --- | --- | --- | --- | --- |
| `CLINICAL_ENCOUNTER_CREATE` | 07:172 "/ Write scope / Encounter, order, administration, emergency action, screening, referral and billing are separate capabilities. A principa..." | named grant, plus the module assignment or relationship check | REQUIRED | - |
| `CLINICAL_ENCOUNTER_LIST` | 07:171 "/ Read scope / Clinical content (diagnosis, treatment, medication reason, screening values, free text) is readable only by principals hol..." | named grant, plus the module assignment or relationship check | REQUIRED | - |
| `CLINICAL_MEDICATION_ORDER_LIST` | 07:171 "/ Read scope / Clinical content (diagnosis, treatment, medication reason, screening values, free text) is readable only by principals hol..." | named grant, plus the module assignment or relationship check | REQUIRED | - |
| `CLINICAL_ENCOUNTER_READ` | 07:171 "/ Read scope / Clinical content (diagnosis, treatment, medication reason, screening values, free text) is readable only by principals hol..." | named grant, plus the module assignment or relationship check | REQUIRED | - |
| `CLINICAL_MEDICATION_ORDER_READ` | 07:171 "/ Read scope / Clinical content (diagnosis, treatment, medication reason, screening values, free text) is readable only by principals hol..." | named grant, plus the module assignment or relationship check | REQUIRED | - |
| `CLINICAL_CONTENT_READ` | 07:171 "/ Read scope / Clinical content (diagnosis, treatment, medication reason, screening values, free text) is readable only by principals hol..." | named grant, plus the module assignment or relationship check | REQUIRED | - |

### addendum-item44 (institution-model thank-you create and dispatch routes)

| Capability | Spec sentence (feature:line) | Proposal | MFA | Not with |
| --- | --- | --- | --- | --- |
| `institution-model.communication.compose` | 62:113 "- FR-011 (BP-BLUEPRINT-0501-COMMUNICATION-COMPOSE-001): A current authorized author MUST compose exact versioned content for one purpose;..." | named grant | NONE | - |
| `institution-model.communication.dispatch` | 62:113 "- FR-011 (BP-BLUEPRINT-0501-COMMUNICATION-COMPOSE-001): A current authorized author MUST compose exact versioned content for one purpose;..." | named grant | REQUIRED | - |

### addendum-boarding (feature 06 separate boarding acts)

| Capability | Spec sentence (feature:line) | Proposal | MFA | Not with |
| --- | --- | --- | --- | --- |
| `boarding.placement.record` | 06:106 "- FR-002 (BP-BOARDING-PLACE-001): The platform MUST make a reviewed inclusive accommodation placement under capacity, eligibility and saf..." | named grant | NONE | - |
| `boarding.occupancy.record` | 06:108 "- FR-003 (BP-BOARDING-OCCUPANCY-001): The platform MUST record current physical occupancy separately from reserved placement and leave pe..." | named grant | NONE | - |
| `boarding.roll_call.record` | 06:110 "- FR-004 (BP-BOARDING-ROLL-CALL-001): The platform MUST record deliberate versioned roll-call observations with an explicit unmarked stat..." | named grant | NONE | - |
| `boarding.leave.approve` | 06:112 "- FR-005 (BP-BOARDING-LEAVE-APPROVE-001): The platform MUST approve or reject one leave request using current custody, policy and an auth..." | named grant | NONE | - |
| `boarding.departure.record` | 06:114 "- FR-006 (BP-BOARDING-DEPART-001): The platform MUST record a boarding departure only as its own authorized custody transition. Approved ..." | named grant | NONE | - |
| `boarding.handover.record` | 06:116 "- FR-007 (BP-BOARDING-HANDOVER-001): The platform MUST record explicit boarding custody handover to a currently authorized recipient. A l..." | named grant | NONE | - |
| `boarding.return.record` | 06:118 "- FR-008 (BP-BOARDING-RETURN-001): The platform MUST record and reconcile a learner's boarding return without silently ending incident or..." | named grant | NONE | - |
| `boarding.welfare.record` | 06:120 "- FR-009 (BP-BOARDING-WELFARE-001): The platform MUST record a confidential boarding welfare support event under a purpose-limited profes..." | named grant | REQUIRED | - |
| `boarding.welfare.read` | 06:220 "/ Read scope / House staff see roster, placement, occupancy and transitions only for their assigned dormitories; welfare content only wit..." | named grant | REQUIRED | - |

### addendum-timetable (TIMETABLE_CAPABILITY_GRANTS_TOKEN)

| Capability | Spec sentence (feature:line) | Proposal | MFA | Not with |
| --- | --- | --- | --- | --- |
| `timetable.draft` | 89:170 "/ Draft operation / catalogued draft capability for the leaf school (timetable officer); can read/write only drafts of that school. /" | named grant | REQUIRED | `timetable.publish` |
| `timetable.publish` | 89:171 "/ Publish operation / separate publish capability, not implied by draft; conflict-of-interest and separation-of-duty rules per policy (th..." | named grant | REQUIRED | `timetable.draft` |
| `timetable.view` | 89:172 "/ View operation / learner sees only their own projection; teacher sees assigned classes; parent/guardian sees linked learners only where..." | named grant, plus the module assignment or relationship check | NONE | - |
| `timetable.withdraw` | 89:173 "/ Withdraw/supersede operation / separate capability and effect; cannot publish. /" | named grant | REQUIRED | - |
| `timetable.exception.record` | 89:95 "- FR-003 (BP-BLUEPRINT-0515-001): NestJS MUST evaluate collisions against the exact published offering versions and the configured collis..." | named grant | REQUIRED | - |
| `timetable.utilization.read` | 89:99 "- FR-007 (BP-BLUEPRINT-0516-001): Utilization reporting MUST state scope, interval, source versions and completeness; a report with omitt..." | named grant | NONE | - |
| `timetable.policy.configure` | 89:93 "- FR-001 (BP-BLUEPRINT-0514-001): The timetable projection model MUST be selected by the institution's configured, versioned allocation p..." | named grant | REQUIRED | - |

### addendum-drafting (platform operations drafting acts)

| Capability | Spec sentence (feature:line) | Proposal | MFA | Not with |
| --- | --- | --- | --- | --- |
| `evidence_hold.draft` | no spec line on dev names a holder: feature 30 FR-088 (PROVISIONAL) | deferred, refused: a grant alone unblocks nothing, or no route asks the id | - | - |
| `national_exam_result.draft` | no spec line on dev names a holder: feature 30 FR-088 (PROVISIONAL) | deferred, refused: a grant alone unblocks nothing, or no route asks the id | - | - |

### addendum-tvet (TVET request drafting)

| Capability | Spec sentence (feature:line) | Proposal | MFA | Not with |
| --- | --- | --- | --- | --- |
| `tvet.assessor_qualification.request` | no spec line on dev names a holder: feature 30 FR-088 (PROVISIONAL) | deferred, refused: a grant alone unblocks nothing, or no route asks the id | - | - |
| `tvet.placement_record.request` | no spec line on dev names a holder: feature 30 FR-088 (PROVISIONAL) | deferred, refused: a grant alone unblocks nothing, or no route asks the id | - | - |

### addendum-records (cloud draft rows: records)

| Capability | Spec sentence (feature:line) | Proposal | MFA | Not with |
| --- | --- | --- | --- | --- |
| `record-boundaries.report-card.issue` | 31:72 "As a teacher, school administrator and guardian (when enabled) I want to issue one content-addressed report-card projection from exact pu..." | named grant | REQUIRED | - |
| `record-boundaries.report-card.reissue` | 31:72 "As a teacher, school administrator and guardian (when enabled) I want to issue one content-addressed report-card projection from exact pu..." | named grant | REQUIRED | - |
| `transcript.issue` | 90:247 "/ Registrar / issuer / builds and signs artifacts within their school; the signing operation is separate from the preparer; issuer identi..." | named grant | REQUIRED | `transcript.prepare` |
| `transcript.prepare` | 90:88 "As a learner, registrar and recipient I want to interim/final and official/unofficial to be independent labels, with the as-of source set..." | named grant | NONE | `transcript.issue` |
| `transcript.request.read` | 90:299 "Portal (MUI v7), registrar and academic office (GradesManager, ReportCardGenerator, university registrar/Dashboard, dean/Dashboard, dvc/D..." | named grant | NONE | - |

### addendum-counseling (cloud draft rows: counseling)

| Capability | Spec sentence (feature:line) | Proposal | MFA | Not with |
| --- | --- | --- | --- | --- |
| `counseling.case.read` | 10:571 "* And amendments preserve the original version and authorized professionals see only assigned minimum case data" | named grant, plus the module assignment or relationship check | REQUIRED | - |
| `counseling.disclose.authorize` | 10:48 "As a disclosure authorizer (a separately authorized professional) I want to authorize a disclosure by naming reason, recipient, lawful ba..." | named grant | REQUIRED | - |
| `counseling.disclose.request` | 10:185 "/ POST / /counseling/cases/{caseId}/disclosures / RequestDisclosureDto {reason, recipient, lawful_basis_code, fields[], intent_id} / 201 ..." | named grant, plus the module assignment or relationship check | NONE | - |
| `counseling.note.read` | 10:30 "So that the original wording is preserved, only assigned professionals read it, and administrators and referrers cannot" | named grant, plus the module assignment or relationship check | REQUIRED | - |
| `counseling.note.write` | 10:28 "As an assigned counsellor I want to create and amend a case note under my assigned counseling purpose" | named grant, plus the module assignment or relationship check | NONE | - |
| `counseling.plan.write` | 10:38 "As an assigned counsellor I want to create or revise a support plan and share only a recipient-specific action with a teacher" | named grant, plus the module assignment or relationship check | REQUIRED | - |
| `counseling.referral.create` | 10:18 "As a class teacher (referrer) I want to submit a counseling referral that carries only the minimum fields and then see a permitted status..." | named grant | NONE | - |
| `counseling.safeguarding.hold` | 10:58 "As a safeguarding lead I want to hold safeguarding evidence under a distinct restricted purpose and retention authority" | named grant | REQUIRED | - |
| `counseling.safeguarding.read` | 10:191 "/ GET / /counseling/cases/{caseId}/safeguarding-holds / PageQueryDto / 200 Page<HoldDto> / counseling.safeguarding.read plus assignment; ..." | named grant, plus the module assignment or relationship check | REQUIRED | - |
| `counseling.safety.act` | 10:580 "* When counsellor C shares one support action with teacher T, consent is then revoked (and in a second run T's assignment to learner L en..." | named grant, plus the module assignment or relationship check | REQUIRED | - |

### addendum-people (cloud draft rows: people)

| Capability | Spec sentence (feature:line) | Proposal | MFA | Not with |
| --- | --- | --- | --- | --- |
| `employment.capture.configure` | 43:45 "As a security-conscious administrator enabling QR or card capture I want to QR and card events to bind the current person and device or c..." | named grant | REQUIRED | - |
| `employment.transition.record` | 16:58 "As a HR administrator I want to record resignation, contract end, retirement, death closure or transfer on the actual employee, contract ..." | named grant | REQUIRED | - |
| `staff.directory.read` | 17:38 "As a ordinary line manager I want to see assignment and contact fields for my reports only" | named grant, plus the module assignment or relationship check | NONE | - |

### addendum-tertiary (cloud draft rows: tertiary registration and hostel)

| Capability | Spec sentence (feature:line) | Proposal | MFA | Not with |
| --- | --- | --- | --- | --- |
| `TERTIARY_DRAFT_DELEGATE` | 88:135 "- FR-023 (BP-TERTIARY-REGISTRATION-DRAFT-001; atomic requirement; full-scope proposal, outside the pilot subset): An authorised learner o..." | named grant, plus the module assignment or relationship check | NONE | - |
| `TERTIARY_REGISTRATION_ADD` | 88:204 "/ Registration actors / The learner (self), or a delegated actor with an explicit current relationship and capability; an advisor or regi..." | named grant, plus the module assignment or relationship check | REQUIRED | - |
| `TERTIARY_REGISTRATION_CORRECT` | 88:204 "/ Registration actors / The learner (self), or a delegated actor with an explicit current relationship and capability; an advisor or regi..." | named grant, plus the module assignment or relationship check | REQUIRED | - |
| `TERTIARY_REGISTRATION_DROP` | 88:204 "/ Registration actors / The learner (self), or a delegated actor with an explicit current relationship and capability; an advisor or regi..." | named grant, plus the module assignment or relationship check | REQUIRED | - |
| `TERTIARY_REGISTRATION_SUBMIT` | 88:204 "/ Registration actors / The learner (self), or a delegated actor with an explicit current relationship and capability; an advisor or regi..." | named grant, plus the module assignment or relationship check | REQUIRED | - |
| `TERTIARY_REGISTRATION_SWAP` | 88:204 "/ Registration actors / The learner (self), or a delegated actor with an explicit current relationship and capability; an advisor or regi..." | named grant, plus the module assignment or relationship check | REQUIRED | - |
| `TERTIARY_REGISTRATION_WITHDRAW` | 88:204 "/ Registration actors / The learner (self), or a delegated actor with an explicit current relationship and capability; an advisor or regi..." | named grant, plus the module assignment or relationship check | REQUIRED | - |

### addendum-other (cloud draft rows: communication)

| Capability | Spec sentence (feature:line) | Proposal | MFA | Not with |
| --- | --- | --- | --- | --- |
| `communication.outbox.read` | 09:216 "/ GET / /communication/dispatches/{id} / none / 200 {states per recipient and channel; verified cost_minor as exact integer text with ISO..." | named grant | NONE | - |

### addendum-lms (staff grant admission: assignment drafting)

| Capability | Spec sentence (feature:line) | Proposal | MFA | Not with |
| --- | --- | --- | --- | --- |
| `lms.assignment.author` | 65:129 "/ Creator authority / A creator needs a current staff assignment to that class/subject or offering plus the exact assignment-authoring ca..." | named grant, plus the module assignment or relationship check | NONE | - |

## 4. Bindings that are not capability grants

| Binding | Served by |
| --- | --- |
| SCHOOL_NOMINATION_SOURCE, SCHOOL_APPROVERS, REPORT_CARD_DELIVERY_APPROVERS, ResearchCatalogueApproverPort, PROCUREMENT_APPROVER_PORT | approver naming (built), never a capability grant |
| OPERATOR_ROSTER_SOURCE, PLATFORM_OPERATORS, PLATFORM_OPERATOR_AUTHORITY, CONTROL_PLANE_AUTHORITY, CohortProfileLifecycleAuthority | platform operator authority |
| TENANT_OWNER_RECORD_SOURCE | the tenant owner record |
| TertiaryAccommodationGrants, SECURITY_LIFECYCLE_AUTHORITY | their capability ids are not declared on dev: no holder until listed |

## 5. What still needs the owner

1. The three items of section 2 and the duty pairs.
2. A second administrator for a one-administrator school (issued by the
   platform operator, as today).
3. Every "no holder: refused" row that the product wants: a spec sentence
   naming the holder comes first.
4. Whether finance acts in feature 18 and 48 should move into the two finance
   roles instead of named grants.
