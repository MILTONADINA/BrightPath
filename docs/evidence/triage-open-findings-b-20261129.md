# Triage of parked findings, OPEN-FINDINGS.md lines 49 to 94 (2026-11-29)

Tree: 6417831f0f (batch 37 head plus one batch). Read-only triage: no code changed, no test suite run. Checks used: grep, sed, git log, git show, node reads of backend/openapi.json.

Counts per state (objects, parts counted separately): BUILD 32, DECIDE 22, FIXED 15, OWNER_ACT 3, STALE 3

JSON twin: docs/evidence/triage-open-findings-b-20261129.json

| Line | Part | State | Title |
| --- | --- | --- | --- |
| 49 | a | BUILD | iOS Firebase configured at plugin registration, bypasses PushProviderGate |
| 49 | b | OWNER_ACT | iOS Firebase options supplied through the gate once a provider is admitted |
| 50 | a | BUILD | Lint remainder after batch 22: 42 over-long files, 12 errors, warnings |
| 51 |  | BUILD | Flutter send path still offers attachmentUrl; must send attachment_file_id |
| 52 |  | STALE | Webhook retention is not an owner item; provider callbacks enter NestJS |
| 53 |  | BUILD | Native logout port not wired (UnbuiltNativeLogoutPort is the default) |
| 54 |  | FIXED | Invigilator replacement replay returns a different body than first write |
| 55 | 1a | FIXED | Research ethics revoke: publish response schema under the 201 it returns |
| 55 | 1b | DECIDE | Does 201 on a transition conform to the API status-code rule? |
| 55 | 2 | FIXED | Invigilator replacement replay body |
| 55 | 3 | STALE | Builders told to print jest summary and real exit status unpiped |
| 56 |  | BUILD | packages/shared client.ts exceeds max-lines; no lint script |
| 57 | a | FIXED | enrolment-prerequisite-policies publish: publish schema under its 201 |
| 57 | b | BUILD | TVET programme-reference create returns request_digest |
| 57 | c | DECIDE | Offer local_deadline travels as UTC-midnight date-time though input is YYYY-MM-DD |
| 58 | a | FIXED | M-Pesa callback URL accepted only an Edge path the spec forbids |
| 58 | b | FIXED | Comm provider callback bound @Body before raw-byte verification |
| 59 |  | FIXED | ADR-012 A1 provenance wording citing both owner messages |
| 60 |  | STALE | TRUST-R3 signature path stated wrongly (own PR approval) |
| 61 |  | FIXED | TRUST-R3: owner signs by running the prepared command |
| 62 |  | FIXED | Payroll correction approval documents 200 but route sends 201 |
| 63 | a | BUILD | Portal dead code after batch 31 (accept-invitation) |
| 63 | b | BUILD | Sign-in answered after sign-out leaves session; cold-start sign-in skips purge |
| 64 |  | DECIDE | Edge Functions take tenant_id from body under service-role credential |
| 65 |  | BUILD | increment_usage_counter writes count_value only; current_value stays 0 |
| 66 |  | DECIDE | Nine catalogue entries carry scope_kind PRE_PRINCIPAL; responses carry tenantId |
| 67 |  | BUILD | Measured release-authority modules import unmeasured same-directory code |
| 68 | a | FIXED | Gate 56 batch 32: close two alumni baseline entries; WP-06 replay shapes |
| 68 | b | FIXED | WP-06: alumni transitions 201, complaint replay, engagement/complete age |
| 69 |  | DECIDE | ADR-007 pre-principal defects: D10-9, MFA, recovery, setup, CSRF after reload |
| 70 |  | BUILD | Mobile SDK generator emits numeric enum as string (NativeBindDto.protocolVersion) |
| 71 | a | FIXED | WP-07: assets/receipts and maintenance/faults replay bodies; reservations status |
| 71 | b | DECIDE | POST /assets/stores/reservations answers 201 for HOLD, RELEASE and CONSUME |
| 72 |  | BUILD | Queue drain boundary: registry JOB entry must key on runDrainJob |
| 73 |  | DECIDE | Clinic erasure restricts visits at other schools of the same tenant |
| 74 | a | BUILD | Live-defects commits (3ea0976b40, 643ac7461f, f957c3bd17, 0bdb11917c) not on dev |
| 74 | c | BUILD | Cross-tab CSRF re-derive (f957c3bd17) needs rebase onto batch-31 client files |
| 75 |  | BUILD | Dart SDK wires 16 numeric enum constants as strings; two backend DTO schema defects |
| 76 |  | BUILD | 21 gitleaks findings in backend/src working tree |
| 77 |  | BUILD | School-fee M-Pesa initiation: no admission check, Safaricom fallback host |
| 78 |  | BUILD | ADR-012 F18 residuals: cascade delete, console revoke, device rows |
| 79 | a | DECIDE | Feature 09 conversation dispatch: what audience_ref denotes |
| 79 | b | DECIDE | FR-022 and FR-024 have no requirement id; register one each |
| 80 | a | OWNER_ACT | List A rows 16/17 admission and PROFILE-R2 amendment set; calendar AC-005 |
| 80 | b | DECIDE | Row 15 calendar served with AC-005 PENDING: consistent with STRUCT-GLOBAL-AC-PENDING? |
| 81 | a | BUILD | Feature 10 FR-009 id; counselling bundle shipped; classify health/maintenance/sync |
| 81 | b | DECIDE | Are /health/students, medical-records, immunizations and maintenance health/security family? |
| 82 |  | FIXED | Capped grant read used for set decisions: currentGrantSchools and identity rows |
| 83 |  | FIXED | Ceremony reader without ceilings; are issue limit and window fixed? |
| 84 | a | BUILD | Portal MFA helper still calls disabled legacy factor writes |
| 84 | b | DECIDE | Do contact-verification OTP flows count as an authentication authority (G3.2)? |
| 84 | c | BUILD | Edge Function and control-plane catalogue rows have no build-time check |
| 85 |  | BUILD | Backup-drill tests assert no bp-backup-drill-* container exists on the host |
| 86 |  | DECIDE | Attendance register approval has no counterpart in the governed model |
| 87 |  | BUILD | Capped grant reads: forbidden-purpose deny over capped read; revocation in query |
| 88 | a | DECIDE | Does OWNER-FILE-001 cover GET /documents/:id/download and 7 other file routes? |
| 88 | b | BUILD | report.processor.ts signed URLs not covered by a queue-job census |
| 88 | c | BUILD | G5.2 grades and finance UI 'saved needs a server acknowledgement' assertions |
| 88 | d | BUILD | Portal transcript page maps .map over subjects the backend returns as one object |
| 89 | a | DECIDE | Admin temp-password forced change ends caller's own session |
| 89 | b | BUILD | Owed provider revoke never retried in a restricted runtime |
| 89 | c | BUILD | Same-millisecond session cutoff residual |
| 90 | a | DECIDE | K14-F17: which student statuses permit a new membership |
| 90 | b | DECIDE | FR-005 supersession for row 55: outcomes, actor, capability, withdrawal call |
| 90 | c | DECIDE | Feature 96 line 188 'retry action for retryable codes': no route, no code list |
| 90 | d | OWNER_ACT | Native sign-out bound on failed bind (15 s) and ADR-012 A2 signature |
| 91 | a | BUILD | Finance collection/adjustments guards do not refuse a client-named ungranted sibling school |
| 91 | b | BUILD | GENERIC_SYNC ids make POST /sync/:table answer 503 instead of 404 for static paths |
| 91 | c | DECIDE | G5.5 'no path echo' criterion and envelope meta.path |
| 92 | a | DECIDE | Commercial row 03: where the entitlement end date lives |
| 92 | b | DECIDE | Commercial row 03: first school's entitlement keys |
| 92 | c | BUILD | OWNER-COMMERCIAL-001.md says OPEN while queue and decisions say DECIDED |
| 92 | d | BUILD | finance-writer-callgraph spec fails 2 of 21 on 10 s Prisma timeout under load |
| 93 |  | DECIDE | Row 50 learner-only onboarding: enrollment_date, replay store, LB-08, duplicate number |
| 94 |  | FIXED | Gate [41] control-plane test fixture lacked a valid empty ledger |

## Line 49 part a: iOS Firebase configured at plugin registration, bypasses PushProviderGate [BUILD]

Evidence: No GoogleService-Info.plist is in the tree (ls apps/flutter/ios/Runner shows none) but apps/flutter/ios/Runner.xcodeproj/project.pbxproj:22,69,153,294 reference it as a bundled Resource and apps/flutter/ios/Runner/.gitignore:3 un-ignores it. AppDelegate never calls FirebaseApp.configure (Info.plist:28-30); Dart gate is PushProviderGate.initializeFirebase (apps/flutter/lib/core/notifications/push_provider_admission.dart:62-90).

Next: Files: a new Dart or shell build check under apps/flutter/test or scripts (plus its wiring into scripts/ci-local-gates.sh) and apps/flutter/ios/Runner.xcodeproj/project.pbxproj. Behaviour: the check fails when a GoogleService-Info.plist exists under apps/flutter/ios or is referenced in a Resources build phase while PushProviderAdmission.current.admitted is false. Requirement: apps/flutter/ios/Runner/Info.plist:28 'FCM must not start a token or installation before PushProviderGate admits push'. Test first: a fixture tree with the plist and not admitted must fail the check, the repository tree must pass. Must not change: PushProviderGate API, push_provider_gate_test.dart assertions, no plist added.

## Line 49 part b: iOS Firebase options supplied through the gate once a provider is admitted [OWNER_ACT]

Evidence: Firebase.initializeApp() in push_provider_admission.dart:66 takes its options from the bundled plist; supplying options through the gate needs a real Firebase project's iOS app id and key.

Next: Owner act: create or name the Firebase project and iOS app (provider account, OWNER-PROVIDER-001) and admit the push provider. Until then part a is the only buildable work; no agent may create the provider account.

## Line 50 part a: Lint remainder after batch 22: 42 over-long files, 12 errors, warnings [BUILD]

Evidence: Not re-measured (no lint run allowed in this job). The cited caps are unchanged: AGENTS.md:149 'Backend services are capped at 200 lines, controllers at 150, portal source at 300'. packages/shared/src/api/client.ts is 376 lines (wc -l) and packages/shared/package.json has no lint script.

Next: One job 'lint5' on a quiet machine: (1) list backend files over their caps that prettier cannot format, split each into cohesive helpers (AGENTS.md:149 'Extract cohesive helpers instead of weakening caps'), then run prettier; (2) fix the 12 non-prettier errors incl. employment-relationships.controller.routes.ts; (3) type getRequest() in release-authority-fence.interceptor.ts (release-authority code: verifier + CTO review); (4) the 9 portal warnings, but the 3 exit-checklist files are pinned by scripts/cross-repo-contracts/staff--us-17-1-payroll-separation.test.mjs, so update that pin test in the same commit. Test first: gate [15a]/[15b] command output before and after. Must not change: caps, baselines, no eslint-disable.

## Line 51: Flutter send path still offers attachmentUrl; must send attachment_file_id [BUILD]

Evidence: Server refuses it: backend/openapi.json:338334 attachment_url 'Deprecated and refused (feature-09 FR-025)'. Portal moved in ce0a258219 (git log confirms). Still open: apps/flutter/lib/features/messaging/repositories/messages_repository.dart:26,36 and providers/conversation_messages_send.dart:7,14,30,44,61 and data/message_replay_dispatch.dart:67 send attachmentUrl; apps/portal/src/lib/api/conversationTypes.ts:28 still types attachment_url?.

Next: Files: the three Flutter messaging files above plus message_offline_queue.dart, message_mappers.dart, message_models.dart. Behaviour: the send path carries attachment_file_id of a confirmed file (reserve, transfer, confirm, send) and never a URL. Requirement: features/feature-09-communication-moderation.md:100 'attachments MUST use the file lifecycle of Feature 15, never a public or provider URL'. Test first: a Flutter test that a send with an attachment issues reserve, bytes transfer, confirm, then a send body holding attachment_file_id and no attachmentUrl key; queued legacy intents carrying attachmentUrl are quarantined, not replayed. Must not change: server refusal, generated SDK files by hand, portal client.

## Line 52: Webhook retention is not an owner item; provider callbacks enter NestJS [STALE]

Evidence: Superseded by the correction at line 58 of the same file ('per-provider ingress is NOT plain engineering'). Its engineering residue is now FIXED on this tree: backend/src/finance/subscription-mpesa-provider.helper.ts:30-37 no longer requires the Edge path, .env.example:118-119 says 'leave MPESA_CALLBACK_URL empty', docs/api/WEBHOOKS.md:67 'Legacy endpoint (never register it)'.

## Line 53: Native logout port not wired (UnbuiltNativeLogoutPort is the default) [BUILD]

Evidence: apps/flutter/lib/core/auth/auth_sign_out.dart:30-31 default is UnbuiltNativeLogoutPort; HttpNativeLogoutPort exists (apps/flutter/lib/core/auth/http_native_logout_port.dart:13) with apps/flutter/test/core/auth/http_native_logout_port_test.dart, but no code overrides nativeLogoutPortProvider.

Next: Files: apps/flutter/lib/core/auth/auth_sign_out.dart (200-line cap, extract if needed), the sign-in ceremony that must call bindCurrentSession, and the app composition root. Behaviour: with the ADR-012 profile admitted, nativeLogoutPortProvider yields HttpNativeLogoutPort and an online logout reaches the backend native logout route; with the profile not admitted the Unbuilt port stays. Requirement: ADR-012 amendment A1 / native_logout_port.dart:1 'ADR-012 7.1: the typed port for server-side native logout'; auth_sign_out.dart:28 'Approved composition may override'. Test first: f8_logout_purge_test.dart variant asserting one POST to the native logout route when admitted and none when not. Must not change: tombstone/pending semantics, no token in logs, activation itself stays an owner act.

## Line 54: Invigilator replacement replay returns a different body than first write [FIXED]

Evidence: e0ad5c28f6 (fix(university): an invigilator replace replay answers the first write) and 088c5d35e8; backend/src/university/university-exam-invigilator-replace.helper.ts (readReplacement, replacementView); proving test backend/src/university/university-exam-invigilator-lifecycle.controller.response-shape.spec.ts (added in e0ad5c28f6). Published DTO UniversityExamInvigilatorReplacementView. I did not run it. Sweep of other WP reports: ad9f19233e and 088c5d35e8 cover receipts, faults, complaints, result corrections.

## Line 55 part 1a: Research ethics revoke: publish response schema under the 201 it returns [FIXED]

Evidence: backend/openapi.json POST /api/v1/university/research/{id}/ethics-approvals/{approvalId}/revoke answers 201 with a typed schema (node check of backend/openapi.json); spec backend/src/university/university-research-ethics.controller.response-shape.spec.ts. Status code unchanged.

## Line 55 part 1b: Does 201 on a transition conform to the API status-code rule? [DECIDE]

Evidence: Searched docs/architecture/specs/API_DESIGN_SPEC.md for 'status code', '201', 'transition' (only line 374 'Tests independently cover every state/transition'); features/feature-87 and BLUEPRINT.md name no status for transitions; no document states the rule.

Next: Question: should a POST that moves a record between states (not a create) answer 200 or 201? Candidates: (A) keep 201 as Nest sends it today, zero client change, documented per route (restrictive: no behaviour change); (B) 200 for transitions, 201 only for creates, needs an @HttpCode change on every transition route and portal/Flutter readers checked; (C) 200 for all idempotent replays and 201 for first writes, most complex and contradicts byte-identical replay (088c5d35e8). Add the chosen sentence to API_DESIGN_SPEC.md.

## Line 55 part 2: Invigilator replacement replay body [FIXED]

Evidence: Same as line 54: e0ad5c28f6.

## Line 55 part 3: Builders told to print jest summary and real exit status unpiped [STALE]

Evidence: The instruction is already in the worker task templates (tools/workers/tasks/gates-20261126/gate-56-wp10.md:28 and gate-56-wp11.md:28: 'print the jest summary line and the real exit status unpiped'); the audit tool lives outside this repo.

## Line 56: packages/shared client.ts exceeds max-lines; no lint script [BUILD]

Evidence: packages/shared/src/api/client.ts is 376 lines (wc -l; AGENTS.md:149 caps portal source at 300); packages/shared/package.json scripts are build, typecheck, test only.

Next: Files: packages/shared/src/api/client.ts (split into cohesive modules, keep the public exports of packages/shared/src/api/index.ts), packages/shared/package.json (add a lint script running the portal eslint config over src), CI gate listing. Requirement: AGENTS.md:149. Test first: the existing vitest suite in packages/shared (response-shape-guard.spec.ts, error-envelope.spec.ts) plus apps/portal/src/tests/lib/api/session-interleavings.verify.test.ts must stay green; add a test that every export is still re-exported. Must not change: CSRF header behaviour (client.ts:115,228), no lint suppressions. Do after the held CSRF commit is integrated (line 74).

## Line 57 part a: enrolment-prerequisite-policies publish: publish schema under its 201 [FIXED]

Evidence: backend/openapi.json POST /api/v1/enrolment-prerequisite-policies/{id}/publish answers 201 with schema; spec backend/src/enrolment-create/enrolment-prerequisite.controller.response-shape.spec.ts.

## Line 57 part b: TVET programme-reference create returns request_digest [BUILD]

Evidence: backend/src/tvet/competency/tvet-competency-programme-references.service.ts:54 selects request_digest and line ~69 'return prior' returns the row, so the digest leaves the service.

Next: Files: that service and its response DTO/spec. Behaviour: the create response omits request_digest like the other feature-91 writes (tvet-competency-unit-write.helper.ts shows the pattern to match). Requirement: API_DESIGN_SPEC.md:38-39 the idempotency key is bound to an effect-defining digest; no document makes the digest a client field. Test first: a response-shape spec asserting exact keys without request_digest. Must not change: replay comparison via request_digest inside the service (tvet-competency-intent.ts:40).

## Line 57 part c: Offer local_deadline travels as UTC-midnight date-time though input is YYYY-MM-DD [DECIDE]

Evidence: Searched docs/architecture/specs/API_DESIGN_SPEC.md (no 'date-only' or 'YYYY-MM-DD' rule), the other specs (only PLATFORM_INVARIANTS_SPEC.md:6011 about hire date), features/feature-04-admissions.md. Input is date-only (backend/src/admissions/dto/issue-offer.dto.ts:17,49); response is date-time (admissions-command-response.dto.ts:136-139) while list-applications.query.dto.ts:170 already uses format 'date'.

Next: Question: is a calendar-date column a date on the wire? Candidates: (A) date-only 'YYYY-MM-DD' everywhere, matching the input and list DTO, breaks any client parsing a date-time (cost: portal and Dart regenerate); (B) keep date-time, document it, no change (restrictive: no contract change); (C) send both fields for one release, cost of two fields. Record the rule in API_DESIGN_SPEC.md.

## Line 58 part a: M-Pesa callback URL accepted only an Edge path the spec forbids [FIXED]

Evidence: backend/src/finance/subscription-mpesa-provider.helper.ts:30-37 (comment names O-55-6, path requirement removed); proof backend/src/finance/subscription-mpesa-provider.helper.spec.ts:152-157 (the Edge path-secret form now resolves to null); .env.example:118-119 leaves MPESA_CALLBACK_URL empty. Ran nothing.

## Line 58 part b: Comm provider callback bound @Body before raw-byte verification [FIXED]

Evidence: backend/src/communication/provider-callback/comm-provider-callback.controller.ts:33 'The handler binds no @Body'; raw request taken at :54; proof backend/src/communication/provider-callback/comm-provider-callback-raw-bytes.spec.ts:134 'refuses the same bytes with one byte changed before any parse'.

## Line 59: ADR-012 A1 provenance wording citing both owner messages [FIXED]

Evidence: 3b5babbe75 docs(adr-012): amendment A1 acceptance cites both owner messages and their order; docs/architecture/ADR/ADR-012-NATIVE-SESSION-CUSTODY.md:644-648 quotes 'i approve and accept.' at 4:00 and 'ok' at 4:06. Docs-only, no test.

## Line 60: TRUST-R3 signature path stated wrongly (own PR approval) [STALE]

Evidence: Superseded by line 61 and by the signed receipt: docs/product/owner-decisions/ADR007_TRUST_R3_PRACTICE_STACK_RECEIPT.md:3-5 'Status: SIGNED ... The owner ran the signing command themselves'; commit b01ee64e02.

## Line 61: TRUST-R3: owner signs by running the prepared command [FIXED]

Evidence: b01ee64e02 docs(owner): TRUST-R3 receipt ... (signed by the owner); receipt lines 3-7 record owner-run signing and the 2:12 AM 'i accept'. Not re-verified on GitHub in this job (no network).

## Line 62: Payroll correction approval documents 200 but route sends 201 [FIXED]

Evidence: 8459897b16: backend/src/staff/payroll.correction.controller.ts:75 'POST without @HttpCode: Nest sends 201, so 201 is what is documented'; proof backend/src/staff/payroll.correction.controller.response-shape.spec.ts (asserts no @HttpCode and one documented 2xx, 201). Whether it should be 200 is the open question recorded at line 55 part 1b.

## Line 63 part a: Portal dead code after batch 31 (accept-invitation) [BUILD]

Evidence: apps/portal/src/pages/accept-invitation/invitationToken.ts exists and grep for imports of it finds none; formatInvitationRoleLabel (acceptInvitationViews.helpers.ts:110) and GENERIC_ACCEPT_FAILURE_MESSAGE (:88) have no other reference in apps/portal/src.

Next: Files: delete invitationToken.ts; remove the two exports and anything only they use; keep AcceptInvitation.US-96.3.test.tsx and us-05-3-accept-invitation-bff.test.tsx green. Requirement: AGENTS.md:149 portal source caps and no dead code convention. Test first: those two tests plus tsc before the delete. Must not change: accept-invitation behaviour.

## Line 63 part b: Sign-in answered after sign-out leaves session; cold-start sign-in skips purge [BUILD]

Evidence: Verifier pins live in apps/portal/src/tests/lib/api/session-interleavings.verify.test.ts (exists on this tree); I did not run or read the interleavings, so the two defects are unconfirmed here.

Next: Files: apps/portal/src/lib/web-session/* and apps/portal/src/lib/api/backend-api-client.ts. Behaviour: a sign-in whose response arrives after a sign-out began is discarded (no cookie state) and a cold-start sign-in runs the principal-changed purge. Requirement: ADR-005 (docs/architecture/ADR/ADR-005-WEB-SESSION-BFF.md). Test first: two new interleaving cases in session-interleavings.verify.test.ts that fail today. Must not change: CSRF handling, BFF endpoints.

## Line 64: Edge Functions take tenant_id from body under service-role credential [DECIDE]

Evidence: Searched supabase/AGENTS.md and docs/architecture/specs/SECURITY_SPEC.md for 'server_derived_tenant' and signed-claim wording; the finding itself says it is an owner security-design item and no document chooses a design.

Next: Question: how must a retained Edge Function bind tenant when called with the service key? Candidates: (A) backend-signed short-lived claim over tenant, operation and body digest, verified by the function (cost: shared secret in function env, rotation, helps little while the service key is a root credential); (B) retire the retained functions into NestJS (cost: migration of each function, removes the path; restrictive); (C) record that the registry's 'server_derived_tenant' holds backend-side only and downgrade the registry label (cost: honest label, no new protection).

## Line 65: increment_usage_counter writes count_value only; current_value stays 0 [BUILD]

Evidence: supabase/migrations/20260709130000_increment_usage_counter.sql DO UPDATE sets only count_value; backend/src/platform/platform-quota-breaches.helper.ts:57,65 reads qc.current_value; supabase/functions/send-whatsapp/usage-metering.ts:130 calls the rpc.

Next: Files: a NEW migration supabase/migrations/<ts>_usage_counter_current_value.sql (never edit the old one) that replaces increment_usage_counter so it also adds p_increment to current_value on conflict and inserts it on first write (decide in the spec comment whether the two columns must stay equal, see 20260709120000_create_usage_counters.sql:11 'entitlements writes count_value; billing writes current_value'). Test first: a PGlite migration test beside supabase/migrations/tests/r124_usage_counter_periods.test.mjs calling the function twice and expecting both columns. Must not change: signature, SECURITY DEFINER, existing rows beyond what the test names. Queue after gate 56 (now done).

## Line 66: Nine catalogue entries carry scope_kind PRE_PRINCIPAL; responses carry tenantId [DECIDE]

Evidence: docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md:749-751 'This ADR admits exactly three operations as PRE_PRINCIPAL' (login, refresh, logout); backend/src/release-catalogue/release-catalogue.entries.ts has scope_kind: 'PRE_PRINCIPAL' at lines 360,387,415,443,471,499,525,552,583 (nine), including public.lead.contact_submit (:436). ADR-007 is 'Status: Proposed' (line 3), the amendment is owner-decided.

Next: Question: which operations may be PRE_PRINCIPAL once the ADR-007 amendment (draft v4, docs/evidence/adr007-preprincipal-amendment-draft-v4-notes-20261128.md) is decided? Candidates: (A) widen the closed list to the nine (cost: ADR amendment and owner receipt, weaker boundary); (B) keep three, re-class the other six (health, version policy, status, contact, oauth callback...) under a new scope kind such as PUBLIC_UNAUTHENTICATED (cost: schema value and guards); (C) keep three and drop the six from the first release profile (restrictive, costs features). Do not implement before the owner decides.

## Line 67: Measured release-authority modules import unmeasured same-directory code [BUILD]

Evidence: TCB_MODULES at backend/src/release-authority/production-boot-probe.helper.ts:37 lists the measured basenames; no closure check exists (grep for 'closure' in backend/src/release-authority/*.spec.ts only hits adr007-dependencies-na.spec.ts and release-auth-manifest-admission.spec.ts, neither is an import-closure test). 95d54b67f8 fixed only the tenth module.

Next: Files: a new backend/src/release-authority/tcb-import-closure.spec.ts, TCB_MODULES in production-boot-probe.helper.ts (release-authority code: verifier and CTO review), and docs/evidence. Behaviour: read what docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md requires the measurement to cover, then list the nine imported modules in TCB_MODULES or record per module why it is outside, and a spec that parses relative imports of each measured module and fails on any unlisted one, with an explicit shrink-only allowlist. Test first: the closure spec failing with the current 9 gaps. Must not change: measurement digests of already-listed modules without an owner receipt; no baseline lowered.

## Line 68 part a: Gate 56 batch 32: close two alumni baseline entries; WP-06 replay shapes [FIXED]

Evidence: 0a00074e35 chore(contract): the route baseline shrinks by the two alumni entries; grep of backend/src/common/validation/controller-contract-baseline.json finds neither AlumniContributionCustodyController nor AlumniContributionModelController.

## Line 68 part b: WP-06: alumni transitions 201, complaint replay, engagement/complete age [FIXED]

Evidence: Complaint replay: ad9f19233e/088c5d35e8 (alumni-mentorship-relationship.controller.response-shape.spec.ts). Transition routes publish schemas (alumni kill-switch/withdraw 201 in backend/openapi.json). engagement/complete: backend/src/alumni/dto/alumni-contribution-response.dto.ts:108 types indeterminate_age_seconds 'number | null', published as the documented variance. The 200/201 status choice is the open question at line 55 part 1b.

## Line 69: ADR-007 pre-principal defects: D10-9, MFA, recovery, setup, CSRF after reload [DECIDE]

Evidence: All four still hold on this tree: (1) no code enforces D10-9 containment beyond backend/src/release-authority/profile-selector.helper.ts:88-93 (ADR-007 lines 715-716 require it); (2)(3) release-catalogue.entries.ts has no entry for MFA verification, recovery, setup or invitation preview/accept (ids list lines 353-760 and 1580-2775 contain none); (4) apps/portal/src/lib/web-session/csrf-proof.ts:7 'a page reload re-reads it from GET /auth/web-session/status'. ADR-007 Status Proposed (line 3). The entry itself says fix after the owner decides.

Next: Question: how does the amendment treat stage-two users who must still reach MFA verify, recovery and setup? Candidates: (A) add pre-principal catalogue entries for those ceremonies (cost: widens the closed list of line 749-751); (B) put them behind stage one only with a ceremony credential rather than a principal (cost: new credential class); (C) keep status outside stage two and add a CSRF re-issue route usable at stage one (restrictive for tenancy, small). Item (1) D10-9 containment is BUILD only after the amendment names the shape.

## Line 70: Mobile SDK generator emits numeric enum as string (NativeBindDto.protocolVersion) [BUILD]

Evidence: backend/openapi.json NativeBindDto.protocolVersion is {type:number, enum:[1]} (node check); packages/dart-sdk/lib/src/model/native_bind_dto.dart:20-22 still generates NativeBindDtoProtocolVersionEnum, a string EnumClass; apps/flutter/lib/core/auth/http_native_logout_port.dart:51 works around it by sending the literal 1 and bind omits the field.

Next: Files: scripts/mobile-dart-sdk/templates/model.mustache (and extract-mobile-openapi.mjs), then regenerate with scripts/mobile-dart-sdk.sh and review the whole diff. Behaviour: an integer enum serialises to an integer on the wire; sweep every numeric enum in the mobile projection (INV-VERIFY-013 sweep). Test first: a case in scripts/mobile-dart-sdk/extract-mobile-openapi.test.mjs for a numeric enum plus a Dart serialisation round trip test. Requirement: AGENTS.md rule 9 'One Source of Truth for Contracts'. Must not change: generated files by hand, bind behaviour. Shares its rule with line 75 (do together).

## Line 71 part a: WP-07: assets/receipts and maintenance/faults replay bodies; reservations status [FIXED]

Evidence: 088c5d35e8 (assets/receipts and maintenance/faults answer one DTO each) and ad9f19233e/8d021e7db9; specs *.response-shape.spec.ts in backend/src/assets.

## Line 71 part b: POST /assets/stores/reservations answers 201 for HOLD, RELEASE and CONSUME [DECIDE]

Evidence: Same API status-code gap as line 55 part 1b: API_DESIGN_SPEC.md has no transition-status rule; backend/openapi.json publishes 201 with schema for /api/v1/assets/stores/reservations.

Next: Question: same as line 55 part 1b. Candidates: (A) keep 201 for all three (restrictive, no change); (B) 201 for HOLD and 200 for RELEASE and CONSUME (cost: split handler or dynamic status, client check); (C) separate routes per transition (cost: new catalogue operations). Decide once for all transitions.

## Line 72: Queue drain boundary: registry JOB entry must key on runDrainJob [BUILD]

Evidence: backend/src/queues/job-drain-run.helper.ts:32 calls refuseUnmodelledExecution(runDrainJob, job); job-drain.service.ts:119 calls runDrainJob; the registry kind 'JOB' exists (release-authority-execution-boundary.helper.ts:18,84) but no drain entry and no spec asserts the handler identity.

Next: Files: the ADR-007 execution-boundary registry module in backend/src/release-authority and a new spec beside backend/src/queues/job-drain-run.helper.ts. Behaviour: the drain's JOB entry is keyed on runDrainJob and a test proves the registered handler is the function JobDrainService calls. Requirement: release-authority-execution-boundary.helper.ts:111 (JOB entries). Test first: the identity spec failing until the entry exists. Blocked on the drain admission design at line 89(b); do together with it.

## Line 73: Clinic erasure restricts visits at other schools of the same tenant [DECIDE]

Evidence: Searched features/feature-83-security-privacy-telemetry.md (US-83.11 at line 107 covers whole-inventory erasure, no school scope), BLUEPRINT.md (no 'erasure' with 'school' match), docs/product/PRODUCT_DEVELOPMENT_PLAN.md:837. Nothing states one school's case authority; kept as built.

Next: Question: may one school's approved erasure case restrict a learner's visits at a sibling school? Candidates: (A) tenant-wide as built (restrictive, privacy-safe, wrong for group customers with separate controllers); (B) case limited to the deciding school's visits (cost: a school predicate in the erasure transaction, a learner restricted in one school only); (C) tenant-wide only when the tenant has a single controller flag (cost: new setting). Counsel items (lawful basis LB-08, single-use export capability, pre-11-28 completion metadata) stay separate counsel/BUILD notes.

## Line 74 part a: Live-defects commits (3ea0976b40, 643ac7461f, f957c3bd17, 0bdb11917c) not on dev [BUILD]

Evidence: git log --oneline -1 for all four shas answers 'unknown revision' in this repo; the commits exist only in clone work/w-verify-live-defects-1128 (git log shows 0bdb11917c, f957c3bd17, 643ac7461f, 3ea0976b40). On this tree 'research.grant.issue' has no match in backend/src and backend/src/auth-ceremonies/recovery*.ts has no bearer or cutoff match, so neither change is integrated. The finished follow-ups (clones w-research-grants-capability-complete-1128 head c5dab9008f, w-recovery-revocation-complete-1128 head 3d2ca2b241) are also not on this tree.

Next: One integration job per change, cherry-pick only (playbook lesson 35), never a hand merge: (a) research grants: cherry-pick 3ea0976b40 then the completion commits from the follow-up clone, verifier re-run; (b) recovery revocation: 643ac7461f plus follow-ups from w-recovery-revocation-complete-1128; (d) verifier pins 0bdb11917c. Test first: the pins in 0bdb11917c fail on dev before the cherry-picks. Must not change: other branch content; each package is one commit.

## Line 74 part c: Cross-tab CSRF re-derive (f957c3bd17) needs rebase onto batch-31 client files [BUILD]

Evidence: packages/shared/src/api/client.ts has no re-derive path (grep for 'rotated' finds only the refresh comment at :99); apps/portal/src/tests/lib/api/session-interleavings.verify.test.ts exists on this tree.

Next: A job rebases the f957c3bd17 change onto packages/shared/src/api/client.ts and apps/portal/src/lib/api/backend-api-client.ts as they are now, then a verifier re-runs session-interleavings.verify.test.ts. Test first: add the cross-tab interleaving case to that file. Must not change: CSRF memory-only rule (csrf-proof.ts:2-7). Combine with the client.ts split at line 56.

## Line 75: Dart SDK wires 16 numeric enum constants as strings; two backend DTO schema defects [BUILD]

Evidence: packages/dart-sdk/lib/src/model/passkey_algorithm_dto.dart:22-25,153-158 still generates PasskeyAlgorithmDtoAlgEnum (n7, n257) as a string EnumClass; backend/openapi.json components.schemas.TransportErrorResponseDto.properties.data is {type:number, nullable:true, enum:[null]} and IctServiceApprovedReferenceDto.properties.kind is {type:number, enum:[]} (node check).

Next: Parts: (a) apply the integer-enum rule of line 70 to the full-SDK templates and scripts/regenerate_contract_apis.sh, regenerate, review diff; (b) fix the decorators in the TransportErrorResponseDto DTO (data as null) and IctServiceApprovedReferenceDto (kind with its real value set), run swagger:export and the freshness check. Test first: an openapi schema assertion that no numeric property has an empty or null-only enum. Requirement: AGENTS.md rule 4 'Replace it only through the canonical, pinned generation scripts'. Must not change: hand edits to generated code.

## Line 76: 21 gitleaks findings in backend/src working tree [BUILD]

Evidence: Not re-run here (job forbids tools beyond node/grep/git log). The cited files exist, e.g. backend/src/library/library-reservation-authz.guard.ts and backend/src/analytics/analytics.controller.spec.ts.

Next: Job: run 'gitleaks dir backend/src --redact' on a quiet machine, list type/file/line only, replace each fixture literal with a value built from a helper; a real secret is rotated by the owner (then OWNER_ACT for that one), never allowlisted. Test first: the gitleaks dir run reporting 21 before and 0 after. Must not change: .gitleaks allowlists, git history.

## Line 77: School-fee M-Pesa initiation: no admission check, Safaricom fallback host [BUILD]

Evidence: backend/src/financial/financial-mpesa.service.ts:147 'callbackUrl: this.mpesaCallbackUrl || `${baseUrl}/callback`' (baseUrl is the Safaricom host, :139-140) and the file has no call to the callback-admission helper that subscription M-Pesa uses (backend/src/finance/subscription-mpesa-callback-admission.helper.ts); parser prefixes not re-checked.

Next: Files: backend/src/financial/financial-mpesa.service.ts (200-line cap, extract), a shared admission helper. Behaviour: before any outbound call or row the initiation answers the existing 503 while no contract is admitted, and the fallback host is removed. Requirement: features/feature-55-api-provider-observability.md:59 'Each explicitly admitted provider callback operation MUST have its own catalogue identity'. Test first: a spec with MPESA_CALLBACK_URL unset expecting 503 and zero fetch/DB calls. Part b: sweep card, SMS, WhatsApp, push, email initiation for the same order (admission before side effect) with one spec each; part c: uniform parser-failure refusal and inflate:false for /integrations/callbacks, /payments/providers, /integrations/video/webhooks like comm-provider-callback-raw-parser.helper.ts. Money code: CTO line review. Must not change: subscription M-Pesa behaviour.

## Line 78: ADR-012 F18 residuals: cascade delete, console revoke, device rows [BUILD]

Evidence: supabase/migrations/20261128171000_native_session_custody_events.sql has no match for 'ON DELETE CASCADE', 'auth.users' or a delete trigger (grep); backend/src/auth/web-native-credentials.helper.ts:398 revokeOne writes custody rows without a surface check before.

Next: One job, three parts: (1) a NEW migration with a BEFORE DELETE step inside the deletion transaction writing a custody event before cascade; PGlite test deleting an auth user with a native-bound session; (2) security-console session routes revoke at the provider per ADR-012 7.5 (docs/architecture/ADR/ADR-012-NATIVE-SESSION-CUSTODY.md:402); (3) revokeOne writes custody rows only for native-bound sessions. Requirement: ADR-012 F18 (line 533) 'Custody events are audited'. Test first: one failing spec per part. Must not change: existing migrations, ADR-012 F18 wording (amendment A2 awaits the owner).

## Line 79 part a: Feature 09 conversation dispatch: what audience_ref denotes [DECIDE]

Evidence: Searched features/feature-09-communication-moderation.md:215 (API row 'DispatchDto {message_ref, audience_ref, channels[], intent_id}', no definition) and :399 ('a conversation dispatch, POST /communication/dispatches {message_ref}, is not built'), BLUEPRINT.md and docs/product for 'audience_ref': none defines it.

Next: Question: what does audience_ref denote and from which school, purpose and recipient relationship is a conversation message dispatched? Candidates: (A) a conversation id: dispatch to its current participants, school from the conversation (cost: add organization_id and purpose to conversations/conversation_messages, they have neither); (B) a saved audience list owned by a school (cost: new table and authoring UI); (C) no conversation dispatch in release 1, the route answers disabled (restrictive, FR-023 stays NOT_PROVEN).

## Line 79 part b: FR-022 and FR-024 have no requirement id; register one each [DECIDE]

Evidence: features/feature-09-communication-moderation.md:398 DECIDED 'no new id is created and docs/product/PRODUCT_SPEC.md and the register are unchanged'; candidates are in docs/evidence/rowclose-09-comms-appeal-dispatch-20261128.md. The owner's rule in the findings contradicts the :398 decision.

Next: Question: may a new id be registered through BLUEPRINT reconciliation for FR-022 (six independent channels) and FR-024 (capability plus relationship, resource, purpose)? Candidates: (A) register one new id each via docs/architecture/BLUEPRINT_RECONCILIATION.md (cost: reconciliation round, owner-visible); (B) keep :398 as decided and leave both NOT_PROVEN (restrictive); (C) cite BP-COMMS-PROVIDER-CHANNEL-001 for FR-022 only after widening its acceptance text.

## Line 80 part a: List A rows 16/17 admission and PROFILE-R2 amendment set; calendar AC-005 [OWNER_ACT]

Evidence: docs/product/receipts/profile-r1/PROFILE_R2_DELTA_REVIEW_20261128.md exists; admission needs a signed receipt naming the seven LOCALE_LEVEL_STRUCTURE_*/LOCALE_SUBJECT_* operations and the owner's disposition of BP-GLOBAL-AC-005/006 (ADR-007 receipts are signed only by the owner).

Next: Owner act: sign the PROFILE-R2 receipt (owner runs the signing command themselves; agents may draft, never sign). Before that a worker adds the rows to the PROFILE_R2 delta document (docs only).

## Line 80 part b: Row 15 calendar served with AC-005 PENDING: consistent with STRUCT-GLOBAL-AC-PENDING? [DECIDE]

Evidence: Searched docs/product and features/feature-01-academic-publication.md for STRUCT-GLOBAL-AC-PENDING; I did not find an explicit sentence answering whether a module without a feature-local register may serve with AC-005 PENDING.

Next: Question: is a served module without a feature-local register consistent with STRUCT-GLOBAL-AC-PENDING? Candidates: (A) yes, record it as consistent (cost: none, weakest); (B) no, add a feature-local register for calendar before enabling (cost: small docs); (C) serve it only as a pending row in the profile (restrictive).

## Line 81 part a: Feature 10 FR-009 id; counselling bundle shipped; classify health/maintenance/sync [BUILD]

Evidence: features/feature-10-counseling.md:84 FR-009 has no id; apps/portal/src/lib/api/counseling.ts exists and nav-support.ts:50-63 still routes /counselor/dashboard, /counselor/sessions, /counselor/welfare.

Next: Files: features/feature-10-counseling.md (assign BP-BLUEPRINT-0160-001 or 0171-001 per docs/architecture/BLUEPRINT_RECONCILIATION.md), apps/portal routes and nav for counselling, apps/portal/src/lib/api/counseling.ts. Behaviour: the production artifact omits counselling routes, navigation and SDK operations while no profile enables them; the guard still denies a compiled-but-not-enabled operation. Requirement: features/feature-10-counseling.md:84 'its routes, navigation, SDK operations and jobs MUST be absent from the production artifact (owner decision LB-06-F15)'. Test first: a portal build test that scans the bundle for the route table and fails today. Must not change: backend guard denials.

## Line 81 part b: Are /health/students, medical-records, immunizations and maintenance health/security family? [DECIDE]

Evidence: Searched features/feature-07* (lists them out of scope per the finding) and feature 33 (maintenance as inventory): no document assigns a family; backend/src/sync/sync-operation-catalogue.ts:10 notes a clinic_visits write is refused by DTO.

Next: Question: which operation family do those routes belong to? Candidates: (A) health family for the three health routes, inventory for maintenance (cost: new catalogue entries); (B) all unadmitted legacy routes kept behind the release blanket (restrictive); (C) split by data class. Part c, BUILD later: /sync must stop accepting the clinic_visits table once family is decided.

## Line 82: Capped grant read used for set decisions: currentGrantSchools and identity rows [FIXED]

Evidence: backend/src/auth/current-user-authority.helper.ts:100-107 uses currentSchoolGrantRead and returns [] when !read.complete; backend/src/identity/identity-context-rows.helper.ts:34,54 carries 'complete: read.complete'; proofs backend/src/auth/current-user-authority.BP-ACCOUNT-MULTITENANT-001.grant-schools.spec.ts and backend/src/identity/identity-contexts.BP-ACCOUNT-MULTITENANT-001.grant.spec.ts. I did not run them.

## Line 83: Ceremony reader without ceilings; are issue limit and window fixed? [FIXED]

Evidence: 9b3dab1ec6 fix(auth): the ceremony reader's ceilings are the database's CHECK ceilings; backend/src/identity/identity-ceremony.config.ts:5,49-55 uses WEB_CEREMONY_BOUNDS from the shared table; proof backend/src/identity/identity-ceremony.config.spec.ts:36. The open question is answered: features/feature-05-auth-ceremonies.md:155 fixes '3 issuances per account and purpose per 3600 s'. Staging bff.env regeneration remains a MACHINE step: run the staging rebuild script after the ceremony-settings package merges.

## Line 84 part a: Portal MFA helper still calls disabled legacy factor writes [BUILD]

Evidence: apps/portal/src/lib/api/sessions/sessions-mfa.helper.ts:84,88 call POST .../verify and DELETE /security/mfa/methods/${mfaId}.

Next: Files: that helper and its callers. Behaviour: remove the UI path or re-point it to the BFF MFA ceremony; show the disabled state, never a failing request. Requirement: AGENTS.md:59 and the RELEASE.OPERATION.DISABLED answer. Test first: a portal test that no request is sent to /security/mfa/methods. Must not change: the BFF ceremony endpoints.

## Line 84 part b: Do contact-verification OTP flows count as an authentication authority (G3.2)? [DECIDE]

Evidence: Searched docs/architecture/specs/SECURITY_SPEC.md and features/feature-05-auth-ceremonies.md for /auth/otp, /onboarding/otp, /guardians/verify/otp: no sentence classifies them.

Next: Question: is a contact-verification OTP an authentication authority? Candidates: (A) no, it proves control of a contact only and never mints or raises a session (restrictive for authority, needs a guard test); (B) yes for guardian verification, then it needs catalogue entries and rate limits like login; (C) retire the flows. Record in SECURITY_SPEC.

## Line 84 part c: Edge Function and control-plane catalogue rows have no build-time check [BUILD]

Evidence: Only gate [6] checks them per the finding; I did not re-measure.

Next: Files: a new script under scripts/ plus a clause in docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md (AGENTS.md says every gate needs a clause). Behaviour: build fails when an Edge Function or control-plane route has no catalogue row, shrink-only allowlist. Test first: a fixture function without a row fails. Must not change: gate [6].

## Line 85: Backup-drill tests assert no bp-backup-drill-* container exists on the host [BUILD]

Evidence: deploy/selfhost/tests/regression.sh:1012 and :1023 assert [ -z "$(docker ps -aq --filter name=bp-backup-drill-)" ] with no run id.

Next: Files: deploy/selfhost/tests/regression.sh and the drill script's cleanup trap. Behaviour: the filter uses the run's own id (name=bp-backup-drill-$RUN_ID) and the trap removes containers on timeout and signals. Test first: start a foreign bp-backup-drill-other container and show the tests pass. A worker may not run docker, so the verification run is MACHINE: run the regression script on a quiet machine.

## Line 86: Attendance register approval has no counterpart in the governed model [DECIDE]

Evidence: Searched features/feature-01-academic-publication.md:282 ('approve ... separate capabilities; none implies another') and :304, BLUEPRINT.md L3822-3826 (assigned teacher's own commit, BP-ATTENDANCE-COMMIT-001); docs/product: nothing says a school administrator approves a register.

Next: Question: does a school administrator approve a register? Candidates: (A) Reading A: finalising is the teacher's commit, approval not offered (restrictive, deny by default as in force); (B) Reading B: a separate approval capability for the school administrator at the register's school (cost: new capability, catalogue operation, UI); (C) approval only for corrections after commit. Ask when a journey needs it.

## Line 87: Capped grant reads: forbidden-purpose deny over capped read; revocation in query [BUILD]

Evidence: backend/src/common/graph-principal-capabilities-policy-helper.ts:201-216 evaluatePrincipalAuthority calls store.findLiveGrants (drops the complete flag) and decideAuthority applies the forbidden-purpose deny-override at :173; GrantStore has findLiveGrantSet with complete (backend/src/auth/principal-grant.store.ts:70-75,138-160).

Next: Part a: evaluatePrincipalAuthority uses findLiveGrantSet and denies (fail closed, reason such as GRANT_READ_INCOMPLETE) when complete is false and no allowing grant decided it; test with a store fake returning complete:false. Part b: filter revocations inside the query (NOT EXISTS or a Prisma relation) so the cap counts live rows, change the INV-SCALE-001 assertion that names one access_grant_revocations.findMany, and build grant-store fakes that model the read. Requirement: principal-grant.store.ts:70-75 'a set decision must not be made from them'. Must not change: tenant and school predicates.

## Line 88 part a: Does OWNER-FILE-001 cover GET /documents/:id/download and 7 other file routes? [DECIDE]

Evidence: Searched docs/product/owner-decisions for OWNER-FILE-001 scope wording; the finding says only the release blanket refuses these routes and marking them disabled changes dev/test behaviour that feature-79 specs rely on.

Next: Question: is the owner decision scope all file-serving routes or only listed ones? Candidates: (A) all eight, mark them ReleaseOperationDisabled and update feature-79 specs (cost: dev/test change); (B) only listed routes (cost: other seven stay blanket-only); (C) keep the blanket, add a census test (restrictive, no behaviour change).

## Line 88 part b: report.processor.ts signed URLs not covered by a queue-job census [BUILD]

Evidence: backend/src/queues/processors/report.processor.ts:118 calls createSignedUrl; the file has no mention of OWNER-EXPORT-001 (grep).

Next: Files: report.processor.ts and a census spec. Behaviour: the processor refuses while OWNER-EXPORT-001 is not enabled, and a census test lists every queue job that issues a signed URL. Test first: a spec that the job refuses in the restricted profile. Must not change: other processors.

## Line 88 part c: G5.2 grades and finance UI 'saved needs a server acknowledgement' assertions [BUILD]

Evidence: Not built per the finding; not re-measured.

Next: Files: portal grades and finance save components and one test each: the UI shows 'saved' only after the server's 2xx with the receipt, otherwise pending or error. Requirement: docs/architecture/specs/UX_SPEC.md ('Committed/already committed | Requires authoritative receipt'). Must not change: API calls.

## Line 88 part d: Portal transcript page maps .map over subjects the backend returns as one object [BUILD]

Evidence: apps/portal/src/components/students/StudentTranscript.tsx:29,119,239 treats record.subjects as ISubject[]; the backend history row shape was not re-read here, so the mismatch is unconfirmed.

Next: Files: StudentTranscript.tsx and the mapper for the history rows. Test first: a component test fed the real backend row shape (read the DTO first) that crashes today; fix the mapper not the backend.

## Line 89 part a: Admin temp-password forced change ends caller's own session [DECIDE]

Evidence: Searched features/feature-05-auth-ceremonies.md, BLUEPRINT.md and docs/product/*.md for 'temporary password': no matches.

Next: Question: after an administrator-issued temporary password is changed, does the caller keep the current session? Candidates: (A) end all sessions including the caller's (as built, restrictive, forces re-login); (B) keep the caller's session (changePasswordBehindFence with keep), end all others (cost: the fence must prove the caller's session is the fresh one); (C) end all and issue a fresh session in the same response.

## Line 89 part b: Owed provider revoke never retried in a restricted runtime [BUILD]

Evidence: The drain job is not admitted by the catalogue (backend/src/queues/job-drain-run.helper.ts:32 refuses unmodelled execution); ties to line 72.

Next: Design a catalogue-admitted JOB entry for the revoke drain keyed on runDrainJob (line 72), with a spec that a pending revoke is retried after the first tick in a restricted runtime. Release-authority code: verifier and CTO review.

## Line 89 part c: Same-millisecond session cutoff residual [BUILD]

Evidence: Not re-measured.

Next: Test first: a session created and a cutoff set in the same millisecond; the rule must be the stricter (cutoff wins, <=) in the session check. Files: the session cutoff comparison in backend/src/auth and its spec.

## Line 90 part a: K14-F17: which student statuses permit a new membership [DECIDE]

Evidence: Searched features/feature-96-workflow-identity-enrolment.md, features/feature-04-admissions.md:397, BLUEPRINT.md, docs/product for 'current_status': no list of permitting statuses.

Next: Question: which students.current_status values permit a new membership, and is an excluded status 'conflicted' (batch) or a typed refusal (single)? Candidates: (A) active only (row 55; restrictive); (B) active|admitted|enrolled (row 51); (C) no status check as single create does today. Batch and single should share one rule.

## Line 90 part b: FR-005 supersession for row 55: outcomes, actor, capability, withdrawal call [DECIDE]

Evidence: Searched features/feature-96 and docs/product: no superseding outcome set; backend/src/release-catalogue/release-catalogue.entries.ts:2320 has progression.enrolment.withdraw only.

Next: Question: what set of outcomes may supersede, who may, and must a superseding withdrawal call BP-PROGRESSION-WITHDRAW-001 in the same transaction? Candidates: (A) only withdrawal supersedes, same transaction (restrictive, atomic); (B) any outcome supersedes, withdrawal separate (cost: partial states); (C) supersession by school administrator only with capability. 

## Line 90 part c: Feature 96 line 188 'retry action for retryable codes': no route, no code list [DECIDE]

Evidence: features/feature-96-workflow-identity-enrolment.md:188 names the retry action; searched the same file and docs/product: no route and no list of retryable codes.

Next: Question: which codes are retryable and is retry a new route? Candidates: (A) none retryable, remove the sentence (restrictive); (B) a retry route re-submitting the same intent for a closed code list (cost: route, catalogue entry); (C) client resubmits the same intent_id, no route, the list is documented.

## Line 90 part d: Native sign-out bound on failed bind (15 s) and ADR-012 A2 signature [OWNER_ACT]

Evidence: docs/architecture/ADR/ADR-012-AMENDMENT-A1-DRAFT.md exists; A2 draft awaits the owner's signature with the F18 wording clarification.

Next: Owner act: read and sign ADR-012 amendment A2 (agents never sign; ADR-007 rule). The 15 s bound is a candidate value recorded in the amendment; the owner may change it when signing.

## Line 91 part a: Finance collection/adjustments guards do not refuse a client-named ungranted sibling school [BUILD]

Evidence: backend/src/finance-collection/finance-collection-capability.guard.ts:96-115 derives scope as the union of schools where the capability is held and sets req.organizationScope; I did not trace every handler.

Next: Job: for each handler under finance-collection and finance-adjustments, prove with a spec that a body or query organization_id outside the granted set is refused (or ignored with a test), then either mirror SchoolCapabilityGuard's refusal or record why derivation suffices in the guard's comment. Test first: request naming a sibling school. Must not change: derived scope, money code CTO review.

## Line 91 part b: GENERIC_SYNC ids make POST /sync/:table answer 503 instead of 404 for static paths [BUILD]

Evidence: GENERIC_SYNC appears in backend/src/common/guards/release-operation.guard.ts and graph-typed-offline-policy-helper.ts; not re-measured.

Next: Test first: a route-order/oracle spec (backend/src/common/guards/release-operation-disabled.census.G5.5.spec.ts is the neighbour) that a static non-catalogued sync path answers the 404 refusal; then fix the order. Must not change: admitted sync operations.

## Line 91 part c: G5.5 'no path echo' criterion and envelope meta.path [DECIDE]

Evidence: Searched docs/architecture/specs/API_DESIGN_SPEC.md and SECURITY_SPEC.md for 'meta.path' and 'path echo': no rule fixes whether error envelopes may echo the request path.

Next: Question: may the error envelope carry meta.path? Candidates: (A) remove meta.path everywhere (restrictive; clients lose it); (B) keep it but only the route template, never the concrete URL; (C) keep as is, drop the G5.5 criterion.

## Line 92 part a: Commercial row 03: where the entitlement end date lives [DECIDE]

Evidence: Searched docs/product/owner-decisions/OWNER-COMMERCIAL-001.md and OWNER_DECISIONS_2026-10-07.md:327-337 (LB-06-F05 says dates travel in the term sheet): not stated whether the field is an offer term, an activation input or the offer's valid_to.

Next: Question: where does the J-G1 entitlement end date live? Candidates: (A) an explicit required offer term (built); (B) an activation input per school; (C) the offer's valid_to (cost: couples offer expiry to entitlement end). Restrictive: A.

## Line 92 part b: Commercial row 03: first school's entitlement keys [DECIDE]

Evidence: Synthetic offer keeps an empty key set (per the finding); searched OWNER-COMMERCIAL-001.md: no key list.

Next: Question: which entitlement keys does the first school get? Candidates: (A) empty set, everything refused (restrictive); (B) the list-A modules of FIRST_SCHOOL_PORTAL_V1; (C) all keys with quotas.

## Line 92 part c: OWNER-COMMERCIAL-001.md says OPEN while queue and decisions say DECIDED [BUILD]

Evidence: docs/product/owner-decisions/OWNER-COMMERCIAL-001.md:7 'Status | OPEN'; OWNER_DECISION_QUEUE.md:51 and OWNER_DECISIONS_2026-10-07.md:108 'DECIDED, AMENDED (J-C01, J-C03, J-C07, J-C08)'.

Next: Docs-only job: update line 7 of OWNER-COMMERCIAL-001.md to the status the decision record states and cite OWNER_DECISIONS_2026-10-07.md:492. Test first: the docs link/status consistency check if one exists. Must not change: the decision text.

## Line 92 part d: finance-writer-callgraph spec fails 2 of 21 on 10 s Prisma timeout under load [BUILD]

Evidence: Named in the finding; not run here.

Next: Files: finance-writer-callgraph.postgres.integration.spec.ts only. Behaviour: pass a longer timeout in the TEST's $transaction options (never product code) and run it alone then under load. Test first: the spec itself under a loaded machine; verify on a quiet machine (MACHINE run with --maxWorkers=3). Must not change: product transaction options or assertions.

## Line 93: Row 50 learner-only onboarding: enrollment_date, replay store, LB-08, duplicate number [DECIDE]

Evidence: backend/prisma/schema.prisma:6475 'enrollment_date DateTime @db.Date' (non-null) on the model after :6445; searched features/feature-04-admissions.md:397, feature-96, BLUEPRINT.md: no rule for an unenrolled learner's enrollment_date, the LB-08 matrix for date of birth/sex consent, or the school learner number rule.

Next: Questions (add a to d to the PROFILE-R2 answer sheet): (a) enrollment_date for an unenrolled learner: candidates (A) null by migration, (B) the onboarding date (restrictive), (C) a sentinel; (b) replay record: new onboarding-intent table (needs no decision, BUILD after a); (c) LB-08 date of birth and sex consent: counsel; (d) duplicate learner number: (A) per school unique refusal (restrictive), (B) warn, (C) merge. Row 9 session termination and revoke-all redesign: BUILD after the owner decides the sibling-school rule.

## Line 94: Gate [41] control-plane test fixture lacked a valid empty ledger [FIXED]

Evidence: 7d6a811afe (test(masterpiece): give the activate/advance fixture a valid empty ledger so it reaches the canonical-receipt refusal) adds ledger [], cycles {}, redesigns {} to scripts/masterpiece/test_control_plane.py (9 lines); the fix is inside the test. I did not run the test (job forbids suites; the whole file takes an hour): the single-test run on a quiet machine, 'python3 -m pytest scripts/masterpiece/test_control_plane.py -k test_activate_and_atomic_advance_publish_exact_next_repeat', is the MACHINE confirmation.
