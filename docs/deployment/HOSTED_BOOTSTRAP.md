# Hosted bootstrap: owner identity, release-root delivery and the first school

> The single ordered procedure is [HOSTED_RUNBOOK.md](HOSTED_RUNBOOK.md). This
> document retains source contracts, command details and historical findings;
> its numbered sections are references, not a second bring-up order. In
> particular, the current operator-session source is registered and v2 boot can
> install its first signed baseline; prerequisite/provider HTTP proof remains
> separate. Use the runbook's current boundaries.

This is a deployment procedure, not a release approval or a claim that a hosted
project has been exercised. No command here authorizes an agent to sign, deploy,
apply migrations, read credentials or change a live project. The hosted runbook
links here for NYP-02/03/05, OPEN-14 and OPEN-16. Keep public signups, anonymous
sign-in, the Data API and Realtime OFF. Never run seeds against the hosted
project.

## Decisions taken and boundaries

- The bounded hosted-bootstrap task authorizes the engineering choice of a
  one-shot backend operations CLI, not an HTTP endpoint. RBAC's PLATFORM class,
  ADR-006 item 5, OWNER-GRANT-001's fixed platform-operator capabilities,
  OWNER-IDENTITY-001 Option A and feature 21 FR-010/FR-023 govern it. This is
  the deployment owner's initial provider-subject/profile binding, not the
  general `POST /identity/principal-bindings` linking ceremony. It uses the
  provider primary key, never contact equality, and creates no tenant
  membership. The existing runtime resolves this closed platform principal
  through the provider-id-keyed profile. It does not silently populate the
  tenant-scoped `identity_principals` / `identity_provider_bindings` stores or
  claim to finish their still-open general binding ceremony.
- Any historical operator grant or bootstrap audit closes both CLI ceremonies,
  even after revocation, profile disable or missing grant rows. Recovery is
  never a second bootstrap. Both writers use `access-role-grants:platform`'s
  transaction advisory lock. Existing append-only audit storage is the durable
  spent marker; no migration or new global table is required (INV-AUTHZ-090).
- ADR-007 RC-1/BR-16/BR-22 apply: automation produces unsigned evidence only.
  Only the OWNER signs, after viewing the exact payload. Protected root public
  material and pins remain independent deployment inputs, never bundle claims.
- Build provenance is deterministic over compiled JS/JSON, the serverless entry,
  shipping adapter, package inputs and operation catalogue. It excludes the
  entire signed `release-root/` directory, absolute paths, wall-clock times and
  deployment metadata. Adding signatures or a public-material-only commit cannot
  change that provenance; rebuilding different executable bytes requires fresh
  owner signatures. Git deployment identity still has its separate verification.
- Group topology is NOT fabricated to meet a runbook assumption. The admitted
  product design currently provisions STANDALONE only; ADR-006 item 4 makes its
  root the operational leaf. The group journey and missing runtime admission
  operations below remain OPEN. No profile/ratchet/owner gate is weakened.

## 1. First platform operator — OWNER with a delegated DEPLOYER

Prerequisites: fresh migrated hosted database, all locks above read back, no
existing operator, exact approved backend built with `npm run build` in
backend/. The owner uses an isolated deployment-administration process with the
production DATABASE_URL and BRIGHTPATH_HOSTED_BOOTSTRAP_SECRET injected by the
deployment secret environment. No `.env` file is loaded by this CLI. Do not
change NODE_ENV to development to reach a hosted database.

Before creating ANY provider account or application principal, install the
signed v2 baseline on the empty target (HOSTED_RUNBOOK steps 7–8). The bootstrap
measures both populations empty and will refuse even disabled existing accounts.
Once installed, restarts do not replace or re-enable that baseline.

OWNER: create exactly the intended operator in the provider's administrative
Auth Users console while public signups remain OFF. Set its password through the
owner's password manager, confirm its email using the provider administration
ceremony, and record the exact provider UUID (not a lookup by email). Enrol the
required TOTP factors before using platform control-plane operations. Never add
a provider `platform_admin` role or tenant metadata as an application grant.

OWNER: install the temporary deployment secret by NAME; the CLI prompts for its
value rather than recording it in history:

    vercel env add BRIGHTPATH_HOSTED_BOOTSTRAP_SECRET production --cwd backend

The value is dedicated random material of at least 32 characters, not a provider
key, password or signing key. Inject that same protected setting into the
one-shot deployment-admin process. Do not download an env file into the
checkout. The OWNER separately supplies its confirmation to
`BP_BOOTSTRAP_CONFIRMATION` through the secret runner's environment injection.
The expected secret name and confirmation name must differ; passing the expected
name as its own proof fails.

DEPLOYER, in that authorized process, from the repository root:

    export NODE_ENV=production
    export BRIGHTPATH_BOOTSTRAP_DATABASE_HOST='<exact-host-from-approved-DATABASE_URL>'
    node backend/scripts/bootstrap-hosted-operator.mjs \
      --provider-subject '<provider-uuid>' \
      --database-url-env DATABASE_URL \
      --secret-env BP_BOOTSTRAP_CONFIRMATION \
      --reason 'initial hosted platform operator'

No secret value appears in argv. There is deliberately no role, tenant, school,
operations, remote-HTTP or local-mode option. Success is
`HOSTED_BOOTSTRAP_GRANTED grant_id=<opaque-id>`, exit 0. Every refusal,
including provider absence, unconfirmed subject, wrong secret, prior operator,
bad input and a database/audit failure, is `HOSTED_BOOTSTRAP_REFUSED`, exit 1.

Verify, using the owner's existing read-only SQL editor (not a second write):

    SELECT id, tenant_id, school_id, organization_id, status
      FROM public.profiles WHERE id = '<provider-uuid>';
    SELECT id, principal_id, scope_kind, tenant_id, organization_id, role,
           operations, mfa_condition, delegable, status
      FROM public.access_grants WHERE id = '<returned-grant-id>';
    SELECT action, resource_id, outcome_code, details
      FROM public.control_plane_audit_facts
      WHERE action = 'access.platform_grant.bootstrapped';

Require one unscoped active profile for that exact subject; one PLATFORM grant
with null tenant/school, role platform_operator, server-catalogue operations,
MFA REQUIRED and delegable=false; and the corresponding BOOTSTRAPPED audit fact
with channel hosted_bootstrap_cli and only a reason digest. Do not print the
provider's password, tokens, metadata or the bootstrap secret. A repeat must
exit 1 with the generic refusal and leave counts unchanged.

OWNER, immediately after read-back (also after a refused or uncertain attempt):

    vercel env rm BRIGHTPATH_HOSTED_BOOTSTRAP_SECRET production --cwd backend
    unset BRIGHTPATH_HOSTED_BOOTSTRAP_SECRET BP_BOOTSTRAP_CONFIRMATION
    vercel env ls production --cwd backend

Verify the name is absent in deployment settings and the one-shot runner has
terminated. Remove the setting from the deployment secret manager/runner too. A
failed/uncertain command is reconciled by the read-only queries, never by
removing audit or grant rows. The database credential remains owner-controlled.

Rollback: before COMMIT, failures roll profile/grant/audit back together. After
COMMIT the bootstrap is permanently spent. Use the existing operator grant
revocation/replacement and identity incident procedures, preserving history and
the last-live-operator protection. Do not delete the spent audit, disable RLS,
seed another operator, or try the old local CLI against production. A wrong
initial identity requires owner-reviewed forward recovery, not rebootstrap.

## 2. Build, show, owner SIGN, then ship — DEPLOYER and OWNER

All material in `release-root/` is PUBLIC. Private keys never enter the
checkout, CI, Vercel settings, a worker session or the deployed function. Keep
the owner's public request and signing output in an external, controlled
directory until review. The test generator's practice keys are never used for a
real target.

DEPLOYER: compile on the same pinned Node/npm/lockfile toolchain as the host:

    (cd backend && npm run build)
    node backend/scripts/hosted-release-root.mjs prepare '<empty-public-output-dir>' '<owner-public-request.json>'

The public request explicitly supplies: policy_version (positive and newer than
any installation), target `{kind:"VERCEL",project_id,environment}`, public keys
`{key_id,algorithm:"ed25519",public_key,roles,revoked}`, the three quorum rules
(ADMIT_ARTIFACT/ARTIFACT_SIGNER, ADMIT_PROFILE/PROFILE_SIGNER,
APPROVE_WIDENING/OWNER_APPROVER, threshold 1), key_registry_root, recovery_root,
max_clock_skew_ms, owner_ref, issued_at, idempotency_key, artifact_manifest_id
and client_contracts. Those values come from the owner's custody ceremony and
exact target, not guessed defaults. No private-key field exists. `verify` below
rejects invalid policy/receipt/signature inputs; preparation alone approves
nothing.

For v2 explicitly set `boot_policy_schema` to
`brightpath.release-boot-policy.v2` and supply
`runtime_inputs.profile_contract`, `runtime_inputs.baseline_contract` and
`runtime_inputs.baseline_profile_body`, each bound to the independently measured
artifact. `runtime_inputs.profile_contract` accepts either the unchanged
single object or exactly `{"schema":"brightpath.profile-admission-contract-set.v1","contracts":[C1,...,Cn]}` with at least one complete valid contract and
at most one contract per kind. PUBLICATION carries its exact publication id;
SCHOOL/TENANT entries carry only `{kind: 'SCHOOL'}` / `{kind: 'TENANT'}`.
Unknown keys/schema, empty sets, duplicate kinds and ids on kind-only entries
refuse. The hosted producer uses the backend validator and pins the
canonical bytes it actually writes; boot checks the shipped byte pin before
parsing. PUBLICATION selects its exact canonical scope; SCHOOL/TENANT select
by tagged kind, without merge or fallback. The legacy single-object contract
retains exact-scope behavior. `runtime_inputs.baseline_contract` stays a single bootstrap contract.
The policy pins both contract files and the baseline content digest.

For a non-boot PUBLICATION baseline plus a SCHOOL cohort, ship
the complete PUBLICATION and SCHOOL contracts together. The PUBLICATION
manifest follows the exact-three boot baseline; the SCHOOL cohort follows that
PUBLICATION manifest and contains every PUBLICATION operation. Through
served release-control only: PUBLICATION DISABLED -> STAGED, terminalize the
old baseline with the authorized owner act, then PUBLICATION STAGED -> ENABLED;
Then provision and read back the returned tenant/leaf. Only now sign its SCHOOL
profile, WIDEN receipt with a readable intent, and cohort-change document plus
exact canonical membership. Admit SCHOOL, change-cohort, then SCHOOL
DISABLED -> STAGED only, each with fresh purpose-bound elevation and served
HTTP 200 intent read-back before continuing. Invite/setup only after staging,
then run first-school smoke. Never sign a placeholder school scope. The cohort
never leaves STAGED. Keep the boot
baseline bytes unchanged, and obtain independent owner signatures for each
non-boot manifest and required WIDEN receipt. A WIDEN receipt's `intent_id` must
be `sha256:<64 lowercase hex>`, or its outcome can never be read back. Practice-only generation-time
signatures are not real-target owner approval.
The practice from-zero root uses boot-policy v4 and holds its own generated
keys in a private memory-only signer until the post-provision `school`
subcommand finishes. It reads no external private-key file. Neither admitting
another school nor assigning its cohort reinstalls boot policy or changes its
digest: re-installation would invalidate the live baseline's stored policy pin.
Protect and ship `profile-contract.json`, `baseline-contract.json` and the
separately signed `baseline-profile.json` beside the five public files below.
`show-profile BODY [PAYLOAD_OUT]` handles baseline and school/cohort bodies;
`show-widen BODY [PAYLOAD_OUT]` handles root WIDEN receipts. Each prints exact
signing bytes and their digest, optionally creates a payload file without
overwriting, and never signs. See HOSTED_RUNBOOK step 11 for the owner-only
signing continuation; generation alone enables nothing.

`prepare` emits:

- build-provenance.json and build-allowlist.json (unsigned measured inputs);
- boot-policy.json (public policy, independently pinned and covered by the boot
  receipt);
- boot-receipt.body.json and boot-receipt.payload;
- artifact-manifest.body.json and artifact-manifest.payload.

The OWNER signs exactly boot-receipt.payload (RECOVERY_ROOT key) and
artifact-manifest.payload (ARTIFACT_SIGNER key), using the domain-separated
canonical bytes emitted by the backend. They are NOT signatures over the pretty
JSON file or an OpenSSL digest of it. boot-policy.json has no standalone
signature field in its schema: its exact digest is independently installed and
bound by the signed boot receipt. A release/profile activation has its own later
owner receipt; this procedure neither creates nor signs it.

OWNER ONLY, in an offline signing environment, after inspecting the request,
public policy, provenance and corresponding body. The following shell function
is a human signing command; agents and CI MUST NOT run it. OWNER_ROOT_KEY_FILE
and OWNER_ARTIFACT_KEY_FILE refer to owner-custodied offline keys, not
repository or deployment settings. A hardware-backed signing tool with the same
Ed25519 payload semantics may replace OpenSSL.

    SIGN() { openssl pkeyutl -sign -rawin -inkey "$1" -in "$2" -out "$3"; }
    node backend/scripts/hosted-release-root.mjs show "$PUBLIC/boot-receipt.payload"
    SIGN "$OWNER_ROOT_KEY_FILE" "$PUBLIC/boot-receipt.payload" "$PUBLIC/boot-receipt.signature"
    node backend/scripts/hosted-release-root.mjs envelope "$PUBLIC/boot-receipt.body.json" "$PUBLIC/boot-receipt.signature" "$ROOT_KEY_ID"
    node backend/scripts/hosted-release-root.mjs show "$PUBLIC/artifact-manifest.payload"
    SIGN "$OWNER_ARTIFACT_KEY_FILE" "$PUBLIC/artifact-manifest.payload" "$PUBLIC/artifact-manifest.signature"
    node backend/scripts/hosted-release-root.mjs envelope "$PUBLIC/artifact-manifest.body.json" "$PUBLIC/artifact-manifest.signature" "$ARTIFACT_KEY_ID"

DEPLOYER: place ONLY these five public files in backend/release-root/:
boot-policy.json, boot-receipt.json, artifact-manifest.json,
build-provenance.json, build-allowlist.json. Review and deliver those public
bytes through the governed PR/build input path, never the private keys or
`.signature` signing-work files. The entry's fixed paths are derived from the
actual bundle location; absolute paths from a workstation are not installed on
Vercel.

From the repository root, with PUBLIC naming the reviewed public output
directory:

    mkdir -p backend/release-root
    for name in boot-policy.json boot-receipt.json artifact-manifest.json build-provenance.json build-allowlist.json; do
      install -m 444 "$PUBLIC/$name" "backend/release-root/$name"
    done
    node backend/scripts/hosted-release-root.mjs show "$PUBLIC/boot-policy.json"
    node backend/scripts/hosted-release-root.mjs show "$PUBLIC/boot-receipt.json"

The two show commands expose public bytes and their exact sha256 pins, not a
request for another signature. Check these against the owner's independently
reviewed material before installing the pins below.

OWNER: independently install these public deployment settings with
`vercel env add NAME production --cwd backend` (one command per name, prompted
input): BRIGHTPATH_PRODUCTION_BOOT_POLICY_DIGEST,
BRIGHTPATH_PRODUCTION_BOOT_RECEIPT_DIGEST,
BRIGHTPATH_PRODUCTION_BOOT_ROOT_KEY_ID,
BRIGHTPATH_PRODUCTION_BOOT_ROOT_PUBLIC_KEY. The digest spelling is
`sha256:<hex>`, computed over the exact shipped bytes. The public key is the
Ed25519 DER SPKI base64 value, not PEM or a private key. VERCEL_PROJECT_ID and
VERCEL_ENV come from the hosting platform; they must match the signed target. No
RELEASE_BUILD_ALLOWLIST_JSON manual editing is necessary: `prepare` produces
build-allowlist.json from backend catalogue/list-A/TCB inputs, and the entry
loads that projection. A conflicting legacy env value is refused, not widened.

DEPLOYER: verify under the exact protected public pins and target environment:

    node backend/scripts/hosted-release-root.mjs verify backend/release-root

Require exit 0 and HOSTED_RELEASE_VERIFIED. This verifies signatures, policy,
catalogue, provenance and target; it does NOT write a boot-installation row,
admit a profile or activate product traffic. The Vercel buildCommand recompiles
and repeats this check, failing if a file/pin is missing or the built bytes
differ. It sets all five files read-only. includeFiles explicitly ships dist/**,
the full catalogue, release-root/** and the runtime shipping adapter/package
inputs. Never bypass a mismatch by changing a digest to whatever the host built;
reproduce the reviewed toolchain/build and obtain fresh owner signatures.

Verify the deployed target only after owner-authorized promotion: liveness must
answer 200; detailed readiness requires database availability, exact Git
identity and the durably recorded boot receipt. Missing authority answers
readiness 503; product operations still need their own enabled profile. Read
back the exact deployment SHA using the existing deployment verifier. This job
deploys nothing.

Rollback: remove the protected policy/receipt settings and use the governed
previous-artifact promotion. The uninstalled runtime remains closed. Reinstall
only through a newer owner boot receipt; never substitute practice material or
weaken the verifier. A code/lockfile/allow-list change requires re-preparation
and owner review/signatures, not copying an old root into a new build.

## 3. First school: sanctioned implementation sequence and OPEN admission gaps

Do NOT use legacy POST /platform/tenants as aggregate provisioning: it creates a
tenant/slug only. The implemented aggregate operation is:

    POST /api/v1/platform/tenants/provision
    {"owner_contact_email":"<school-owner-contact>","country_code":"<approved-country>","institution_type":"<approved-type>","institution_name":"<school-name>","legal_ack":true,"topology":"STANDALONE","intent_id":"<stable-uuid>"}

The platform operator uses an authenticated MFA/step-up BFF session, same-origin
CSRF and the admitted operation. Provisioning atomically creates the pending
tenant, root organization of type school with no parent, paired schools row and
one pending bootstrap-owner invitation plus audit. It returns tenant_id and
organization_ids; organization_ids[0] is the ADR-006 authorization leaf (not the
schools profile UUID). The first leaf therefore is created by
`tenant-provisioning-aggregate.helper.ts:71` and paired at `:83`, not by a seed
or an operator-chosen leaf id.

The intended next operation is delivery of the existing setup link; the current
production binding explicitly refuses delivery (OPEN-15-DELIVERY below), so do
not claim this sequence can currently be completed on a hosted project. Once
that blocker and admission are resolved, the first school administrator follows
the invitation's BFF setup/password ceremony, authenticates as the verified
provider subject, accepts the single-use invitation and enrols MFA. Acceptance
revalidates the inviter and tenant and atomically binds membership and the fixed
school_administrator grant at that leaf. Delivery failure leaves
INVITATION_UNUSABLE, not an active administrator. Reuse the stable provisioning
intent for reconciliation; do not send a new creation after response loss.

Read back:

    GET /api/v1/platform/tenants/provision/<intent-id>
    SELECT id, tenant_id, type, parent_organization_id FROM public.organizations WHERE tenant_id='<tenant-id>';
    SELECT id, tenant_id, organization_id FROM public.schools WHERE tenant_id='<tenant-id>';
    SELECT scope_kind, organization_id, role, status FROM public.access_grants WHERE tenant_id='<tenant-id>';

Require one coherent root/leaf school pair and ACCEPTED with one SCHOOL-scoped
administrator grant only after invitation acceptance. A pending tenant's trial,
subscription/entitlement and SaaS activation are separate admitted lifecycle
operations, never a guessed tier/default. Rollback uses archive/restrict and
invitation revoke, retaining academic, financial and audit history; no down
migration or record deletion.

Exact acceptance boundaries, through the portal's same-origin session/CSRF
ceremony rather than a token-bearing shell command: POST
/api/v1/auth/setup/complete (RecoveryController), then password sign-in through
the BFF, then POST /api/v1/identity/invitations/accept with the invitation token
and a stable intent_id (IdentityInvitationsController:103). The emailed /accept
fragment is forwarded to /identity/accept in memory. Keep tokens/passwords out
of command history, logs and deployment receipts. Provider creation with public
signups OFF is NOT proven by the persistence/delivery-double test.

OPEN findings (do not claim a working hosted school until resolved):

| Finding                | Source boundary                                                                                                                           | Remaining work                                                                                                                                                                                                                                                                                                                                                                                |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| OPEN-16-GROUP          | backend/src/domain-persistence/tenant-provisioning.service.ts:74; backend/src/common/graph-domain-persistence-policy-helper.ts:599        | GROUP is rejected; STANDALONE root is the leaf per ADR-006 item 4. Group-root provisioning and a group-wide grant/delegation ceremony are a separate vertical change, not an invented first-release operation.                                                                                                                                                                                |
| OPEN-16-ADMISSION      | backend/src/domain-persistence/tenant-platform-lifecycle.controller.ts:75; backend/src/release-catalogue/release-catalogue.entries.ts:688 | The implemented tenant provisioning/invitation lifecycle routes have no typed build-catalogue entries here. Their product/profile requirement rows alone do not mount/admit them. Add reviewed operation contracts and evidence before hosted use; do not add a wildcard.                                                                                                                     |
| OPEN-15-DELIVERY       | backend/src/identity/invitation-setup-link-delivery.adapter.ts:138                                                                        | The provider factory deliberately returns the unconfigured delivery port in a release-restricted runtime. Provisioning's test substitutes delivery and cannot prove hosted email, first provider-user creation or setup with signups OFF. A reviewed production delivery/identity ceremony and its real boundary proof are needed; do not remove the containment check as a runbook shortcut. |
| OPEN-14-CRONS          | backend/vercel.json:12; backend/src/release-catalogue/release-catalogue.entries.ts:688                                                    | Scheduled paths lack typed runtime catalogue mappings. prepare reports OPEN_HOSTED_CRON_UNMAPPED for each; shipping a root does not make those cron requests execute.                                                                                                                                                                                                                         |
| OPEN-RELEASE-INGRESS   | backend/src/release-authority/release-authority-control.controller.ts:64; backend/src/release-catalogue/release-catalogue.entries.ts:690  | ADR-007 authority ingress and the typed release-control catalogue use different route sets. Exact admission/controller/catalogue wiring is required before an operator can activate the first profile.                                                                                                                                                                                        |
| NYP-05-HOSTED-EVIDENCE | backend/src/release-authority/practice-release-stack.helper.ts:70                                                                         | Practice policy success is tested only on an explicitly marked local production-mode target, using shipped bundle bytes. Vercel must refuse it. An owner-custodied, owner-signed staging deployment plus full database/provider/browser journey remains a separate owner act.                                                                                                                 |

## 4. Local verification (DEPLOYER, no live credentials)

From the repository root, using the prepared dependencies and scratch TMPDIR:

    node --test --test-concurrency=2 scripts/hosted-operator-bootstrap.test.mjs
    node --test --test-concurrency=2 scripts/hosted-release-shipping.test.mjs
    cd backend
    npx jest --runTestsByPath src/domain-persistence/tenant-provisioning.bp-tenant-provision-001.spec.ts src/domain-persistence/FR-013.provisioning-recovery.spec.ts src/auth/role-grants/platform-operator-bootstrap.capped-read.spec.ts src/auth/role-grants/grant-review.GRANT-REV-F3-F5.spec.ts src/cli/bootstrap-platform-operator.BP-GRANT-BOOTSTRAP-001.spec.ts src/cli/bootstrap-platform-operator.GRANT-REV-F6.spec.ts src/cli/bootstrap-platform-operator.cov.spec.ts --maxWorkers=2
    NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit

The shipping test copies the declared includeFiles into a fresh function-shaped
bundle, verifies its production loader and HTTP boundary with disposable
practice signatures, and tests missing root, changed bytes, allow-list changes,
missing independent pins and a Vercel target refusal. Its installation/clock
store is explicitly a database double, not evidence of a hosted database,
migration replay, provider signup settings, email delivery or browser ceremony.
The PGlite bootstrap test executes the actual SQL in isolated fixtures; its
advisory-lock shim checks call ordering, not real PostgreSQL lock contention.
The first-school test exercises the real provisioning and acceptance helpers
with persistence/delivery doubles and proves the standalone pair plus GROUP
refusal. Full backend/portal/Flutter suites: NOT RUN in this worker
(orchestrator).
