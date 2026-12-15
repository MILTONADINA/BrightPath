# Practice publication driver — blocked at Step 1

Status: BLOCKED-PRODUCT. The requested operation set includes the other A5
pre-principal ids, not only invitation issue and setup-complete. Implementing
that set requires backend catalogue/adapter and product work prohibited by the
assignment's backend-change stop condition. No generator, driver, runbook or
backend change was made. No stack P command was attempted; there are no new
HTTP status observations, invitation, setup, administrator-login or
e2e-principals results in this report.

## First blocker

ADR-007-AMENDMENT-5-PRE-PRINCIPAL-FIRST-SCHOOL.draft.md:33-38 names
recovery_start, recovery_complete, setup_complete and identity.principal.bind.
The same document at :101-112 requires their catalogue entries and measured
pre-principal vocabulary and explicitly leaves principal binding unimplemented.

backend/src/common/release-pre-principal-ids.ts:49-67 installs only setup_complete
in addition to the original exact-three baseline. Its comment at :50-52 says:

    Only setup is implemented for first-school activation; the other A5 ids
    remain unmapped until their own conformance work. A trusted non-boot signed
    PUBLICATION manifest and owner receipts are still required to admit setup.

The other three ids have no entries under backend/src/release-catalogue.
backend/src/identity/identity-account.controller.ts:61-75 declares the
principal-bindings handler as always refused, with documented HTTP 404 and
RELEASE.OPERATION.DISABLED (a source contract, not a new P HTTP observation).
backend/src/identity/identity-account.service.ts:66-72 unconditionally throws
operationDisabled after its requirement gate. A signed manifest cannot supply
this missing success path. Adding entries/adapters or implementing that path
would require the prohibited backend/product change. Do not substitute a
setup-only operation set without an explicit scope decision.

## Relevant runtime observations from source

- Invitation issue is PUBLICATION, manifest-admission, not a boot bypass:
  backend/src/release-catalogue/release-catalogue.entries.ts:2859-2897.
- Setup-complete is PUBLICATION / PRE_PRINCIPAL, non-boot manifest admitted:
  the same file :2900-2939.
- Execution identity fixes publication scope to the deployment-target key and
  PORTAL/web-production: release-authority-execution-registry.helper.ts:92-124,
  :127-169. Definition installation is not activation.
- The served profile admission route admits DISABLED; transitions are separate:
  release-authority-control.controller.ts:83-117. The full paths are
  POST /api/v1/release-authority/manifests/admit-profile and
  POST /api/v1/release-authority/manifests/transitions.
- A5 :86-94 requires a non-boot, in-window ENABLED PUBLICATION manifest retaining
  the original three. The generator already illustrates signed WIDEN receipts
  for DISABLED -> STAGED and STAGED -> ENABLED, with practice root signing:
  deploy/selfhost/practice/practice-root-core.cjs:421-455. Practice profile signer
  roles and root OWNER_APPROVER are declared at :202-224.
- The runtime document acceptance helper reads the fixed A4 receipt/signature
  paths, not an A5 document: release-control-acceptance.helper.ts:35-43,
  :161-193. The marked, verified practice path returns before requiring owner
  amendment acceptance: release-control-runtime-admission.helper.ts:63-69.
  This is not a BLOCKED-OWNER finding and creates no owner receipt or approval.

## Session command evidence

Repository-root command:

    git grep -n -F -e 'Only setup is implemented for first-school activation' -e 'remain unmapped until their own conformance work' -- backend/src/common/release-pre-principal-ids.ts; git grep -n -F -e 'throw operationDisabled();' -- backend/src/identity/identity-account.service.ts; git grep -n -F -e 'auth.bff.recovery_start' -e 'auth.bff.recovery_complete' -e 'identity.principal.bind' -- backend/src/release-catalogue; result=$?; if [ "$result" = 1 ]; then printf '%s\n' 'BLOCKED-PRODUCT: A5 recovery_start, recovery_complete and principal.bind have no release-catalogue entries'; else exit 1; fi

Exit status: 0 (source inspection, not a passing runtime gate).
Decisive output lines:

    backend/src/common/release-pre-principal-ids.ts:50: * Only setup is implemented for first-school activation; the other A5 ids
    backend/src/common/release-pre-principal-ids.ts:51: * remain unmapped until their own conformance work. A trusted non-boot signed
    backend/src/identity/identity-account.service.ts:72:    throw operationDisabled();
    BLOCKED-PRODUCT: A5 recovery_start, recovery_complete and principal.bind have no release-catalogue entries

Required product decision: authorize a narrower practice publication covering
only installed onboarding operations, or assign the missing A5 backend
conformance/implementation separately. Neither decision is made by this report.
