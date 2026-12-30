# ADR-007 Amendment 8 — Operator product elevation

Status: DRAFT — NOT SIGNED

Document decision only if accepted by the owner; this draft activates nothing.
Roadmap item 55. Only the owner signs. The supervising session's decision of
2026-12-22 00:53 CST narrows this amendment to Part B: the operator's separate
product step-up for restrict, lift and activate. Keep building and rehearsing
with the practice runtime; no owner signature is required before that rehearsal.
No product implementation, catalogue entry, manifest, baseline, pin, generated
projection, canonical invariant, receipt or signature is changed here. A8-B is a
draft requirement label, not an enforced PLATFORM_INVARIANTS_SPEC clause.

## Scope, evidence and authority

The predecessor diagnosis is the source of the problem statement, not a new live
observation made here:
`/Users/milton/Projects/BrightPath-runtime/work/w-diag-release-identity-1221/docs/evidence/release-identity-diagnosis-20261221.md`
(commit supplied by the brief: `518083ba13`), sections 2, 3, 5, 6 and 7.
Its section 2 identifies pending provisioning as a sufficient cause of the status
503 before profile selection. Section 3 distinguishes purpose-only lifecycle
step-up from a bound boot prerequisite. Section 5 inventories 52 other portal
bindings under the same conditional school resolver and separates unmapped shell
reads. Those are source predictions, not 52 newly observed HTTP failures.
The historical journey is referenced there; neither that journey nor its provider,
Docker stack or signing acts is rerun by this draft.

The accepted boundaries retained here are ADR-007 sections 6–7, Amendment 4
sections 6–8 and 10, Amendment 5's non-boot setup boundary, and Amendment 7's
closed policy version and invitation binding. In particular, Amendment 7:17–21
reserves commercial/lifecycle additions for this amendment; it does not already
approve them. INV-SEC-265/269 preserve the school MFA/elevation contract;
INV-SEC-268 preserves invitation proof separation; INV-AUTHZ-175 installs only
the two exact activation adapters, not their missing operator ceremony.
This draft follows Amendment 7's scope/rule/verification/containment structure.

## Considered and not adopted

Part A proposed exact-operation session support before commercial activation:
status for pending/restricted schools and four MFA bootstrap operations for
pending schools. The supervising session for the owner decided on 2026-12-22
00:53 CST: no sign-in before activation; a pending school stays closed. That
proposal is not adopted, including its restricted-status exception. The journey
is provision -> activate -> the administrator's first sign-in. Pending status
and business operations remain refused at identity, before profile selection;
no session-support resolver, MFA admission or lifecycle gate change follows.
The portal must show "not active yet", not a raw 503 or a business screen, using
only an authorized, non-enumerating signal; it must not infer pending from every
unavailable response. If activation requires an administrator action first,
stop that journey at the named step and report its source/contract instead of
admitting pending sign-in. The ordinary regression spec
`backend/src/release-authority/pending-school-stays-closed.A8.spec.ts` pins
pending status/business refusal and active status resolution; it is an isolated
identity/completion proof, not a served portal or signed-profile journey.

## Part B — separately catalogued operator product-elevation ceremony

### A8-B: exact proposed rule and closed binding

Install exactly one additional product ceremony binding, proposed as:

| Field | Proposed value |
| --- | --- |
| Catalogue identity (new, not installed here) | auth.bff.web_session_platform_elevate |
| Exact binding | POST /api/v1/auth/web-session/platform/elevate |
| Owner of handler | Separate method on ElevationCeremonyController; a cohesive helper may be extracted to keep its controller under the cap |
| Catalogue tuple | AUTHENTICATION_BFF / PUBLICATION / CONTROL_PLANE; boot_rule MANIFEST_ADMITTED |
| Runtime execution scope | CONTROL_PLANE(target_key), derived only from the installed target |
| Runtime authentication and transport | USER; PORTAL / web-production; BFF_SESSION only |
| Signed serving profile | Exact target's non-boot PUBLICATION profile; exact operation, dependency and channel membership required |
| Closed elevation purposes | PLATFORM_TENANT_LIFECYCLE only |
| Closed intended effect consumers | saas.activate; tenant.restrict; tenant.restrict.lift |

The PUBLICATION catalogue/profile scope and CONTROL_PLANE runtime identity are
intentionally distinct: executionProfiles already maps CONTROL_PLANE(target_key)
to that target's PUBLICATION profile (release-authority-execution-boundary.helper.ts:160–184).
No fourth signed profile scope is added. This must have its own exact-tuple
product adapter, not be appended to controlPlaneOperation, isControlPlaneExecution,
the control operation list or prerequisite list. Installing its definition alone
opens nothing. This is neither PUBLIC authentication nor a pre-profile route.

The ceremony MUST require a live tenant-less platform-operator principal and
current authenticator-bound BFF session; school/tenant principals, revoked or
expired sessions, missing operator authority, unproved or bearer channels and
request-selected target/school scopes refuse. The ceremony MUST delegate proof,
purpose scope and grant validation to the existing ElevationProofCeremony:
current password plus fresh TOTP on the principal's ACTIVE factor, existing
budgets/audit, session/principal/generation/factor binding, current operator grant
recheck, existing purpose window and invalidation. Do not copy the password/TOTP
implementation or interpret an installed identity as a live operator grant.

This route accepts a purpose-only request: purpose PLATFORM_TENANT_LIFECYCLE,
password, factor_ref and code; no bound_operation, idempotency_key or
evidence_digest boot-operation fields, no tenant/school/role/target selector.
Unknown fields and every other purpose refuse before proof issuance. Existing
response projection/private headers and cookie/CSRF rotation behaviour apply.
Its purpose-only proof retains the current bounded reusable lifecycle window;
it is not represented as Amendment 4's operation-bound, single-use proof.
Effect consumers independently require their own capability and current-session
proof and revalidate target lifecycle/terms. A provision/invitation-bound proof
must never satisfy this purpose-only contract, and this proof must never
satisfy a bound boot prerequisite or release-control operation.

The intended consumers are exactly activate
(POST /api/v1/platform/tenants/:tenantId/subscriptions), restrict
(POST /api/v1/platform/tenants/:tenantId/restrictions), and lift
(POST /api/v1/platform/tenants/:tenantId/restrictions/:restrictionId/lift).
This is a closed consumer/purpose contract, NOT admission of those effect routes.
Restriction/lift are currently unmapped (baseline:2578–2579); their independent
catalogue/adapter/evidence work must be owned explicitly before claiming a full
release journey. Activation keeps INV-AUTHZ-175, approved offer and conclusive
collection evidence; no trial, second provisioning, billing bypass or list-C
operation gains authority. The existing school elevate binding and its SCHOOL
profile, all bound boot prerequisites, Amendment 7, signer classes, key custody,
quorum, first-operator factor binding and release-owner powers are unchanged.

### Activation-offer decision remains separate

If the owner chooses operator-created offers in the separate activation-offer
decision, the draft and approve operations would reuse this SAME
ElevationProofCeremony and transport, not a second password/TOTP implementation.
That decision must explicitly extend the closed consumer map for
saas.catalog.manage / saas.catalog.approve, their purpose mapping, catalogue
entries, enabled profile and exact request propagation. It must preserve distinct
author/approver, immutable approved terms and independent activation evidence.
Nothing here authorizes them now. Today CommercialOfferController.create/approve
(:85–112) omit the acting request when calling authority.assert; the current
lifecycle step-up map admits neither capability. Merely publishing those routes
would not provide an acting-session proof. Owner choice, request handoff and
separation-of-duty tests are prerequisites to that future extension, not a
catalogue-only change. This draft does not choose an operator versus protected
CLI offer path, does not admit a commercial offer effect and does not resolve
the missing December-17 report question.

### Options and CTO recommendation

| Option | Cost / consequence | Recommendation |
| --- | --- | --- |
| B1: new exact product ceremony binding, installed CONTROL_PLANE identity, non-boot publication manifest | One route, DTO projection, exact adapter, caller update and measured artifact/profile reissue; keeps a disjoint school contract | Separate platform routes agreed on 2026-12-22 00:53 CST; build/rehearse in practice, with the exact unsigned contract below still subject to owner review |
| B2: overload existing elevate with school/platform identity dispatch | Adds request-dependent authority modes and ambiguity to one binding/entry; larger regression surface and harder proof of unchanged school behaviour | Not recommended |
| B3: put activation/restriction/lift in boot prerequisites, publish all platform purposes, or relabel school elevate PUBLICATION | Would widen immutable boot/Amendment-7 authority or erase SCHOOL gating | Prohibited |
| B4: keep denial / protected manual operations only | No new runtime authority; the operator release journey remains blocked and cannot be reported complete | Valid containment, not the recommended product outcome |

### Falsifiers and tests

A8-B is false if an authorized tenant-less operator cannot resolve CONTROL_PLANE
and reach selection for the new manifest-enabled ceremony; if that operator
resolves SCHOOL on the old route; if a school principal resolves the platform
binding; if wrong/extra purposes or boot fields issue a proof; or if an omitted,
stopped, expired, foreign or untrusted manifest, invalid channel, absent live
grant, revoked factor/session, replayed TOTP or advanced fence permits it.
A reusable purpose proof satisfying an operation-bound prerequisite is a falsifier.

`backend/src/release-authority/operator-product-elevation.A8-draft.spec.ts`
starts from diagnosis section 6. It discovers the proposed binding on the real
ElevationCeremonyController and requires the real registry definition. It adds
NO fake handler or catalogue row. Four `it.failing` cases specify the platform
positive and school/revoked/channel negatives; they currently fail at the missing
binding assertion, before platform authorization can be tested. Two ordinary
controls prove the existing operator SCHOOL refusal at identity before selection
and the school identity positive. BFF provenance/session custody are doubles;
no operator grant store, password/TOTP ceremony, signed profile or served HTTP
journey is claimed by these draft specs.

Implementation acceptance must convert these requirements to ordinary tests
against the new real handler, prove live operator grant loss, correct/wrong proof
and expiry/session/factor generations, all excluded purposes/fields, absent or
wrong-target manifests/dependencies, normal fences, and exact-wire portal/practice
handoff. Retain real positive bound provisioning/invitation/cohort prerequisites
and SCHOOL elevation, plus v2/v3 refusal of v4-only bindings. Add a real
production-mode operator lifecycle journey only after the effect routes and
profiles are independently admitted. Mutate each new condition and prove its
negative control fails. A green expected-failure suite is not that proof.

### Containment and reversal

Leave the new operation out of production profiles until owner acceptance and
its proofs exist; a marked practice runtime may rehearse beforehand with fresh
practice-only authorities. If a defect appears, disable its exact profile operation and fence
in-flight work, revoke affected elevations/sessions under existing custody rules,
and retain control-plane denial/audit evidence without proof material. Roll back
only to a coherent approved artifact/boot/profile set; old school routes and
bound boot prerequisites remain available only under their existing authority.
No new elevation purpose or storage schema is proposed, so no migration is
presumed. Any storage need discovered later requires its own reviewed additive
migration and persistence proof, never an edited historical migration.

## What the owner signs, and when

No item below is required before a practice-runtime rehearsal. Practice still
requires its own verified, marked target and coherent practice authorities;
practice signatures are not owner signatures and cannot be reused in production.
"Before production" below means before the new binding may serve on a real
target, not merely before its controller definition is compiled into a build.
No signing command in this section was executed by this job. Paths under
`$PUBLIC` and key variables are owner-supplied placeholders, not fabricated
signing inputs. All production signatures are human owner acts, with the exact
key class required by the installed policy, never an agent act.

1. Artifact: this exact file,
   `docs/architecture/ADR/ADR-007-AMENDMENT-8-OPERATOR-PRODUCT-ELEVATION.draft.md`.
   Attests: the Part B route, purpose, runtime/profile scope and closed consumer
   boundary, with Part A not adopted; it approves no offer or runtime activation.
   Tool/item: new item needed in `scripts/sign-owner-receipt.py`; there is no
   A8 item in its registry (`:166–309`). Do not run an invented `A8 ACCEPT`
   command, reuse A7's signature, or add the item in this lane. Its reviewed
   exact-byte pin and owner confirmation phrase must be supplied by that later
   signing-tool change. Before practice: no. Before production: yes, document
   acceptance of the Amendment 7-reserved extension; not a current A8 runtime
   receipt check.
2. File: `docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md`.
   Attests: the exact rebound first-school profile/design/evidence decisions in
   that receipt, not runtime enablement. Existing tool/item: `PROFILE-R2` in
   `scripts/sign-owner-receipt.py:194–206`.
   Preview: `python3 scripts/sign-owner-receipt.py PROFILE-R2 show`.
   Owner command, only after reviewed rebind and all prerequisites close:
   `python3 scripts/sign-owner-receipt.py PROFILE-R2 ACCEPT --allowed-signers '<absolute-owner-allowed-signers-path>'`.
   Typed phrase: `CONFIRM PROFILE-R2`. Before practice: no. Before production:
   yes for this first-school release. This session's preview says
   `Signable now: NO:`: stale pins and section 8 remain; this job changes none.
3. Artifacts: measured `boot-policy.json` and root-signed `boot-receipt.json`
   over `boot-receipt.body.json` / `boot-receipt.payload`, per exact target.
   Attests: installation of that policy digest, verifier/build provenance,
   target, owner reference and anti-rollback version, against the independently
   installed root. The policy is bound by the receipt, not separately signed
   as an invented standalone artifact. Existing producer/assembler:
   `backend/scripts/hosted-release-root.mjs`; no document item id.
   Owner commands: `node backend/scripts/hosted-release-root.mjs show "$PUBLIC/boot-receipt.payload"`,
   then `SIGN "$OWNER_ROOT_KEY_FILE" "$PUBLIC/boot-receipt.payload" "$PUBLIC/boot-receipt.signature"`,
   then `node backend/scripts/hosted-release-root.mjs envelope "$PUBLIC/boot-receipt.body.json" "$PUBLIC/boot-receipt.signature" "$ROOT_KEY_ID"`.
   Before practice: no. Before production: yes, newly measured/reinstalled inputs
   after implementation; retain the v4 closed tables and monotonic installation.
4. Artifact: `artifact-manifest.json` over the final build's
   `artifact-manifest.body.json` / `artifact-manifest.payload`.
   Attests: the measured backend/client members, catalogue, provenance and
   compatibility contracts for that target, with the admitted artifact key.
   Existing producer/assembler: `backend/scripts/hosted-release-root.mjs`;
   no document item id. Owner commands:
   `node backend/scripts/hosted-release-root.mjs show "$PUBLIC/artifact-manifest.payload"`,
   then `SIGN "$OWNER_ARTIFACT_KEY_FILE" "$PUBLIC/artifact-manifest.payload" "$PUBLIC/artifact-manifest.signature"`,
   then `node backend/scripts/hosted-release-root.mjs envelope "$PUBLIC/artifact-manifest.body.json" "$PUBLIC/artifact-manifest.signature" "$ARTIFACT_KEY_ID"`.
   Before practice: no. Before production: yes for the changed built artifact.
5. Artifacts: exact non-boot PUBLICATION profile containing
   `auth.bff.web_session_platform_elevate`, and every SCHOOL/other serving
   profile rebound to the changed artifact; a fresh target's three-only boot
   baseline if its bound artifact/contract changes. Attests: the exact operation
   set, dependency/channel/scope/cohort/window and evidence limits under the
   admitted profile key; admission starts DISABLED, never automatically enabled.
   Existing producer/assembler: `backend/scripts/hosted-release-root.mjs`;
   no document item id. Repeat for each reviewed `$PROFILE` basename:
   `node backend/scripts/hosted-release-root.mjs show-profile "$PUBLIC/$PROFILE.body.json" "$PUBLIC/$PROFILE.payload"`,
   then `SIGN "$OWNER_PROFILE_KEY_FILE" "$PUBLIC/$PROFILE.payload" "$PUBLIC/$PROFILE.signature"`,
   then `node backend/scripts/hosted-release-root.mjs envelope "$PUBLIC/$PROFILE.body.json" "$PUBLIC/$PROFILE.signature" "$PROFILE_KEY_ID"`.
   If the payload already exists, omit show's output-file argument and compare
   its displayed pin; the producer refuses overwrites. Before practice: no.
   Before production: yes for each changed serving profile. Never rebootstrap
   a used/stopped baseline on an existing target; use normal transitions.
6. Artifacts: each target/manifest/edge-specific WIDEN receipt and any widening
   cohort-change receipt needed to install effective authority. Attests: only
   that exact widening/enablement or membership revision, signed by the root
   class, not by the online profile key; an operator session alone cannot widen.
   Existing WIDEN producer/assembler: `backend/scripts/hosted-release-root.mjs`;
   no document item id. Repeat for each reviewed `$WIDEN` basename:
   `node backend/scripts/hosted-release-root.mjs show-widen "$PUBLIC/$WIDEN.body.json" "$PUBLIC/$WIDEN.payload"`,
   then `SIGN "$OWNER_ROOT_KEY_FILE" "$PUBLIC/$WIDEN.payload" "$PUBLIC/$WIDEN.signature"`,
   then `node backend/scripts/hosted-release-root.mjs envelope "$PUBLIC/$WIDEN.body.json" "$PUBLIC/$WIDEN.signature" "$ROOT_KEY_ID"`.
   This is not a cohort-change payload producer: any newly needed signed
   cohort-change packet needs its own reviewed payload preparation/signing item
   (new item needed; none in `scripts/sign-owner-receipt.py:166–309`), under
   ADR-007 D-CP-8 / Amendment 7, not a `show-widen` call. Before practice: no.
   Before production: yes for every applicable widening; no new receipt is
   presumed for an unchanged assignment or a signature-free narrowing.
7. Artifact: the separate written, target-specific live-activation approval
   binding the actual manifest, evidence and recovery controls, required by
   `docs/product/receipts/A5-ACTIVATION-STEP.draft.md:11–16,46–48`.
   Attests: the owner's go/no-go for those exact production inputs, not general
   acceptance of a procedure. Tool/item: new item needed for that exact packet;
   `A5-ACTIVATION` signs the procedure ONLY, not live approval
   (`scripts/sign-owner-receipt.py:298–301`). No executable approval command or
   confirmation phrase exists for an unprepared target packet. Before practice:
   no. Before production: yes before the authorized enablement, in addition to
   the machine-verifiable signatures above.

For the existing runtime payload commands, `SIGN` is the owner-only offline
helper from `docs/deployment/HOSTED_RUNBOOK.md:373–382`:
`SIGN() { openssl pkeyutl -sign -rawin -inkey "$1" -in "$2" -out "$3"; }`.
It has no document item id or typed confirmation phrase. The producer/assembler
does not itself sign or read a private key (`backend/scripts/hosted-release-root.mjs:2`).
There is a production-preparation gap, stopped at that point only: its `prepare`
accepts v2/v3, not v4 (`:83–87,120–125`), while Amendment 7:13–29 requires the
approved v4 boundary. A future production-packet job must resolve this; do not
substitute v3 or invent a successful v4 prepare command. Practice work continues.

Pre-existing, not a fresh A8 signing debt: the Amendment 4 acceptance receipt
and detached signature at `backend/release-control-acceptance/ADR-007-AMENDMENT-4.receipt`
and `.receipt.sig`. `scripts/sign-adr007-amendment-4.py` signs only that document
(`:37–45,116–122`); its owner command is
`python3 scripts/sign-adr007-amendment-4.py SIGN --allowed-signers '<absolute-owner-allowed-signers-path>'`,
typed phrase `ACCEPT ADR-007 AMENDMENT 4` (`:240`). It refuses to overwrite an
existing receipt (`:209–212`). Production needs that valid existing authority;
practice does not need its owner signature. Do not re-sign it as A8. Likewise
`A7`, `A5-MANIFEST` and `A5-ACTIVATION` are existing document decisions, not
signatures over this new binding or its runtime manifests. Activation-offer
authoring remains a separate owner decision, not an eighth signing act here.

An unsigned build cannot serve this binding in production merely because it
compiles: `backend/src/release-authority/release-control-runtime-admission.helper.ts:42–69`
requires verified boot and, outside marked practice, the owner's Amendment 4
acceptance; `release-authority-control.providers.ts:69–77` otherwise installs
unavailable authority, and `boot-runtime-inputs.helper.ts:76–94` refuses missing
acceptance or mismatched artifact/catalogue contract pins. That acceptance check
verifies ONLY Amendment 4's exact receipt (`release-control-acceptance.helper.ts:23–52,154–167,179–193`),
not Amendment 8: there is no A8-specific runtime receipt latch on this path.
The new build still needs matching root installation and signed artifact/profile
authority (`boot-installation-receipt.helper.ts:79–107,128–157`;
`manifest-admission.helper.ts:227–238,293–294,527–597`), not reused signatures
over old measurements. Amendment 7:17–21 freezes subscription/commercial additions
out of A7 and reserves later change to A8; :34–47 fixes the invitation-bound
operator prerequisite and keeps school elevation separate. Therefore A8 document
acceptance is a distinct owner design act before production, not a claim that
today's code enforces an A8 signature or that signing it replaces the profile,
manifest, root or enablement acts. No new A8 runtime latch is proposed here.

Implementation jobs, measured inputs, acceptance gaps, executed single-file
results and their last lines are in
`docs/evidence/adr007-amendment-8-build-plan-20261222.md`.
Local draft completion establishes neither product repair, code convergence,
release readiness nor live status.
