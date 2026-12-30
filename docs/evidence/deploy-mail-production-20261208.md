# Hosted system mail: implementation checkpoint, 2026-12-08

Status: PARTIAL / NOT SIGNING READY. This is not closure of the hosted launch
blocker, not an enabled release, and not a live-delivery receipt.

## Outcome and limits

Implemented and exercised: a release-restricted system-email boundary that asks
the existing signed ReleaseAuthorityGate for the exact purpose and Resend child
operation, refuses before source resolution when unadmitted, rechecks before CAS
and provider initiation, retains the existing durable effect/idempotency
identity, and records definitive non-delivery as the existing FAILED effect
state. Unknown outcomes, including HTTP 408/409, remain INDETERMINATE. The
catalogued bounded pre-send retry policy is unchanged. No SMTP fallback is
available in production.

The positive test uses in-memory Ed25519 practice signatures and the real
ReleaseAuthorityGate/signature-verification path, with a TEST-ONLY registry and
a mocked fetch transport. Source resolution/reservation in that new gate test is
a test fixture. It is NOT an end-to-end admitted
invitation/recovery/setup-complete HTTP journey, real provider delivery, or a
crash-recoverable outbox proof.

Production still has no candidate child registry or signed ceremony admission. A
valid production profile alone cannot turn the test-only registry into an
installed adapter. No signed PRE_PRINCIPAL list, accepted ADR or release profile
was edited. The draft amendment names the proposed exact parents and children.

## Truth at the boundaries exercised here

| Request                | Unadmitted release-restricted result after this change                                                                                                                | Admitted TEST-ONLY evidence                                                                                                              | Still missing                                                                                                                                             |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Legacy staff setup     | `deliverPendingAccountSetup` throws RELEASE.OPERATION.DISABLED before generating a provider link or invoking send-invitation-email                                    | ACCOUNT_SETUP_LINK child reaches the existing Resend adapter once under a practice-signed child profile; exact retry does not send again | Canonical tenant invitation → mail → accept/setup-complete journey; real tenant/inviter authority and funding; no migration of the legacy saga is claimed |
| Guardian setup         | Same registered refusal before provider/Edge call; guardians remain outside FIRST_SCHOOL_PORTAL_V1                                                                    | No guardian release admission is fabricated                                                                                              | A later guardian profile and its identity/custody approval; not a first-release activation                                                                |
| Password recovery mail | System boundary throws RELEASE.OPERATION.DISABLED before source resolution/reservation/provider call                                                                  | PASSWORD_RECOVERY_LINK child reaches Resend once; existing resolver/link suites also pass separately                                     | Combined admitted recovery request → mail → complete route proof and production registry                                                                  |
| MFA / verification     | MFA in the first release is TOTP, not mail (OWNER-IDENTITY-001). No emailed MFA/OTP is enabled. Unadmitted system verification child refuses before source resolution | ONBOARDING_VERIFICATION_CODE child transport tested only as a dark practice capability                                                   | No first-release email-factor admission is proposed; any later parent/verification policy needs review                                                    |

Baseline command before edits:
`cd backend && npx jest --runTestsByPath src/communication/email/email-resend-transport.helper.spec.ts src/communication/email/system-email/system-email-config.helper.spec.ts src/identity/p1-2-one-staging-configuration.spec.ts src/auth-ceremonies/fr-016-ceremony-release-gate.spec.ts --maxWorkers=2`
returned `Tests:       73 passed, 73 total` (exit 0). That battery exercises the
old production transport/config refusal; it does not establish every production
HTTP journey's response. The initial report's claim that Resend/system-policy
were blanket-refused is supported; a working production onboarding flow is not.

## No-Edge sweep and finance behavior

The new runtime tests call the public helper boundaries with
NODE_ENV=production, not a mocked refusal function. Phone channels refuse before
recipient/dispatch reads or provider access, including when a relay is absent.
Legacy staff and guardian setup refuse before provider link creation. Finance
in-app reminders remain queued; email without an authorized effect reports
failed, never sent. There is no automatic channel switch or claim that tenant
email is activated.

All executable SDK Edge invoke sites remaining in backend/src:

- `queues/provisioning-attempt-reconciliation.helper.ts:151`: legacy
  send-invitation-email, refused by the first statement of
  deliverPendingAccountSetup.
- `communication/communications-dispatch.helper.ts:160`: send-sms, reachable
  only from the phone branch; dispatchCommunicationRecipients refuses phone
  channels before reads or permit consumption.
- `finance/finance-reminder-delivery.helper.ts:267`: dynamic
  send-sms/send-whatsapp; both deliverInvoiceReminder and
  sendResolvedInvoiceReminder refuse those channels before dispatch or claim
  work. Names are constructed at lines 238/244.

The sweep also found queue-name strings in pg-queue.service.ts,
processors/sms.processor.ts and job-payload.helper.ts; these are not Edge calls.
The registry and public-surface-enumeration.json are metadata. The
subscription-mpesa-provider.helper.ts functions/v1 occurrence is a comment about
a retired callback URL. AiClient.invoke takes an object and calls Anthropic, not
an Edge Function. No executable raw functions/v1 URL was found by the AST scan.

`scripts/check-first-release-no-edge.mjs` rejects new name-taking invokes
outside those exact refused legacy files, an added invoke inside an exception,
missing pre-effect refusals, and raw Edge URLs. It is in existing CI gate [6]
and the backend build artifact verifier. Its real-tree result:
`PASS: first-release no-Edge guard (7833 modules scanned)` (exit 0).

## Durable failure visibility and safe recovery

The existing system_email_effects/system_email_audit ledger persists
reservation, CAS initiation and outcomes. Definitive provider refusal or
exhausted provably pre-send retries now records FAILED and its durable OUTCOME
event. If that write fails, the result remains unknown. No retry reopens an
initiated effect, even outside a provider's deduplication horizon. Provider
acceptance is not delivery.

An authorized operator can use this read-only, bounded diagnostic through the
approved operational database access (NOT RUN here):

    SELECT id, purpose, state, created_at, updated_at
    FROM public.system_email_effects
    WHERE scope_class = 'SYSTEM_IDENTITY_EMAIL'
      AND state IN ('FAILED', 'INDETERMINATE')
    ORDER BY updated_at DESC, id DESC
    LIMIT 100;

Do not read message bodies, copy tokens, reset an effect to RESERVED or manually
resend an unknown effect. Reconcile authenticated provider status first.

This ledger is NOT a durable asynchronous delivery outbox. Current link/code
custody is process-local; after secret loss the resolver intentionally refuses.
Atomic source + encrypted payload/outbox enqueue, reviewed
expiry/purge/retention, recovery worker and complete provider-account headroom
remain implementation prerequisites. They are not relabelled DEPLOYMENT or
silently claimed complete.

## Verification run in this session

Focused scoped battery: every email-directory spec plus the touched dispatch,
compose, finance-reminder/invoice-actions, provisioning-reconciliation helpers
and service, staging wiring and new Edge refusal spec, all via --runTestsByPath
and --maxWorkers=2. Result: `Test Suites: 38 passed, 38 total` and
`Tests:       526 passed, 526 total` (exit 0).

Restored gate battery:
`cd backend && npx jest --runTestsByPath src/communication/email/system-email/production-mail-admission.spec.ts src/common/first-release-edge-refusal.spec.ts --maxWorkers=2`
returned `Tests:       20 passed, 20 total` and
`RESTORED_MAIL_GATES_JEST_EXIT=0`.

Mutation runs (each restored before the next; expected nonzero is the proof):

| Mutation                                       | Exact targeted selector / command                                                        | Evidence line                              |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------ |
| Remove initial purpose admission               | production-mail-admission.spec.ts, `-t 'refuses every candidate'`                        | `MUTATION_INITIAL_ADMISSION_JEST_EXIT=1`   |
| Remove signed transport check                  | same spec, `-t 'valid signature for the wrong\|tampered signature'`                      | `MUTATION_TRANSPORT_ADMISSION_JEST_EXIT=1` |
| Bypass durable effect CAS                      | same spec, `-t 'exact retries never send twice'`                                         | `MUTATION_EFFECT_CAS_JEST_EXIT=1`          |
| Remove FAILED persistence                      | same spec, `-t 'bounded pre-send retries'`                                               | `MUTATION_DEAD_LETTER_JEST_EXIT=1`         |
| Invert first-release Edge refusal              | `npx jest --runTestsByPath src/common/first-release-edge-refusal.spec.ts --maxWorkers=2` | `MUTATION_EDGE_REFUSAL_JEST_EXIT=1`        |
| Disable raw Edge URL detector                  | `node --test --test-concurrency=2 scripts/check-first-release-no-edge.test.mjs`          | `MUTATION_EDGE_DETECTOR_NODE_EXIT=1`       |
| Misclassify HTTP 408/409 as definitive failure | production-mail-admission.spec.ts, `-t 'is unknown, never a dead-letter'`                | `MUTATION_AMBIGUOUS_HTTP_JEST_EXIT=1`      |

The production-mail mutation commands all used
`npx jest --runTestsByPath src/communication/email/system-email/production-mail-admission.spec.ts --maxWorkers=2`
plus the selector shown. The restored detector returned
`RESTORED_EDGE_DETECTOR_EXIT=0`; its five Node tests pass. Existing
build-artifact regression tests returned `pass 6`, `fail 0` (exit 0).

Backend type check ran in the background, 1800-second limit, 8192 MB old-space:
`NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit`
returned `BACKEND_TYPECHECK_EXIT=0`; the final-source rerun returned
`FINAL_BACKEND_TYPECHECK_EXIT=0`. The first freshness run detected module
discovery order drift, not a DTO change, and was NOT treated as a pass.

The prescribed offline build and export ran with the freshness script's public
placeholder configuration, no credential files:
`NODE_OPTIONS=--max-old-space-size=12288 npx nest build`, both build artifact
and catalogue verifiers, then `SWAGGER_EXPORT=true ... node dist/main`. Result:
`MAIL_BUILD_AND_OPENAPI_EXPORT_EXIT=0`. The artifact verifier printed
`PASS: backend build artifact is complete (7822 source modules, 7822 emitted modules, 28590 local edges)`.
`node scripts/check-openapi-freshness.mjs` then returned
`PASS: backend/openapi.json exactly matches a fresh deterministic export` and
`OPENAPI_FRESHNESS_EXIT=0`. Parsed-JSON comparison to HEAD before this change
returned
`PASS: regenerated OpenAPI is semantically identical; only JSON ordering changed`
(exit 0). No client schema/projection changed. Regenerated breaking/response
checks returned `REGENERATED_OPENAPI_CONTRACT_EXIT=0`.

After all mutations were restored, the complete scoped battery was rerun:
`Test Suites: 38 passed, 38 total`, `Tests:       526 passed, 526 total`,
`FINAL_SCOPED_MAIL_JEST_EXIT=0`. The two gate suites also returned
`FINAL_RESTORED_MAIL_GATES_EXIT=0` (20 tests).

The required self-check ran: scoped tests; prettier before TypeScript ESLint;
JavaScript ESLint recommended rules for the otherwise unconfigured script files;
spec traceability, tenancy invariants, behavioural proofs and
ratchet-maintenance policy. All four mandatory source gates exited 0 after
adding the clause's Why. Final TypeScript ESLint output:
`FINAL_MAIL_TYPESCRIPT_ESLINT_EXIT=0`; earlier output:
`MAIL_TYPESCRIPT_ESLINT_EXIT=0`, `MAIL_JAVASCRIPT_ESLINT_EXIT=0`. Changed
backend services remain within 200 lines (sender 172, facade 94, boundary 195).
No controller or DTO was edited. OpenAPI breaking/response checks returned
`OPENAPI_CONTRACT_EXITS breaking=0 response=0`; no new exception or baseline was
added. No portal test was changed.

Full backend/portal/Flutter suites: NOT RUN (orchestrator). Canonical backend
Docker receipt / CI-wide convergence: NOT RUN; focused evidence is not canonical
closure. No production service, deployment, database migration apply or owner
signature was performed.

## Assertions changed, not removed

- `backend/src/communication/email/system-email/system-email-config.helper.spec.ts:76`:
  absent/restricted configuration resolving success:false → rejecting with exact
  RELEASE.OPERATION.DISABLED; zero-provider/reservation assertions retained.
- `backend/src/identity/p1-2-one-staging-configuration.spec.ts:285`: generic
  ceremony delivery failure → registered RELEASE.OPERATION.DISABLED;
  no-sink/no-policy/no-provider assertions retained.

## DECISIONS TAKEN

- Follow staff-only profile section 2 and OWNER-IDENTITY-001: no guardian
  activation, email OTP or emailed MFA. The practice verification child does not
  authorize one.
- Retain the single existing EmailService/system-email/Resend path and durable
  effect schema; no second mail transport or global tenant/actor substitution.
- Add the no-Edge check to existing gate [6] and the build verifier; floors
  unchanged.
- Add INV-SEC-145 (allocated as INV-SEC-142 on the branch; renumbered in batch 67 because INV-SEC-142 is the portal same-origin routing clause).
- Draft Amendment 3 and update the ESE requirement checkpoint without modifying
  the accepted ADR, signed receipts or production PRE_PRINCIPAL catalogue.

## Signing readiness and remaining work

NOT READY TO SIGN OR ACTIVATE. The draft is ready for owner/security review, not
an executable production admission package. Still required before signing
readiness: production parent/child catalogue + registry; canonical tenant staff
invitation delivery and admitted completion journey; durable crash-recoverable
outbox with approved secret custody/retention and provider-account headroom;
combined real-boundary ceremony proofs and corresponding mutation evidence.

The task-referenced `docs/evidence/signing/` is absent in this checkout. The
lookup returned exactly `Path not found: docs/evidence/signing`. No existing
show/SIGN script pattern could be verified, and no runnable signing command is
invented here. Preparing and testing that exact owner script remains incomplete.
Never run SIGN from an agent. Signing the draft alone would not install a
catalogue, create an AC-012 receipt, enable a manifest or solve the outbox gap.

DEPLOYMENT (only after the implementation and signed-admission prerequisites):
configure EMAIL_TRANSPORT, RESEND_API_KEY, SYSTEM_EMAIL_SENDER and all required
SYSTEM_EMAIL_* policy names in the owner-controlled secret/configuration store;
verify the sending domain, SPF/DKIM/DMARC and provider account; install the
owner-signed authority/artifact/profile package; prove one real invitation and
one recovery message arrive and complete only on the approved portal origin;
prove provider signups remain off; observe delivery/status reconciliation,
backlog, permanent failures and unknowns; rehearse containment and recovery.
Credentials are names only here. Live delivery itself is unverified.
