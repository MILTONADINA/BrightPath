# Deployment readiness A7 — local bucket bootstrap evidence

Scope: local provisioning/transport rehearsal only, not deployment approval,
live containment evidence, or application lifecycle/scan/cleanup evidence.
FIRST_SCHOOL_PORTAL_V1 still enables no uploads, downloads or attachments under
OWNER-FILE-001. No hosted project, existing stack or application migration was
used by the isolated rehearsal.

## Decisions taken

- Backend policy wins over the old runbook's two-bucket table. Provision all
  seven catalogue buckets. Add the missing quarantine entry to agree with
  FILE_QUARANTINE_BUCKET in the lifecycle policy.
- Derive the 52428800-byte ceiling and exact nine-type MIME union from backend
  constants, not copied script configuration. Reject denied/wildcard MIME and
  unsupported policy expressions.
- Create only missing buckets. Refuse existing configuration drift instead of
  changing populated buckets, and refuse unknown public/unclassified buckets.
- Add INV-STORAGE-030 (origin/dev highest STORAGE id 010 plus the assigned
  offset 20), the file-policy row in API_DESIGN_SPEC, and gate [71] registration
  for the unit suite (floor 23) and real-provider rehearsal. Existing
  assertions, floors and baselines are unchanged.
- Generate disposable credentials in memory and pass them only through runtime
  environment. Disable service logging and redact generated credentials from
  captured child output as defense in depth.

## Reproduce

From the repository root with prepared dependencies, Node.js 20+, Docker and
Docker Compose:

```sh
node --test --test-concurrency=2 deploy/selfhost/tests/file-bucket-bootstrap.test.mjs
node scripts/run-file-bucket-bootstrap-proof.mjs
```

The runner validates canonical image pins, loopback ingress, project-scoped
volumes and no fixed container names. It runs bootstrap twice against the real
pinned Storage API, then checks project teardown. Every bucket's control object
is authenticated-read before the public-read probe. Signed negative uploads use
one byte of a disallowed MIME type and 52428801 bytes of an allowed type. The
three probe paths per bucket are removed and checked absent.

## Actual real-provider output

Command:
`node scripts/run-file-bucket-bootstrap-proof.mjs; rc=$?; printf 'bucket-compose-proof exit=%s\n' "$rc"; exit "$rc"`

```text
PASS isolation: project=bp-a7-buckets-143fef08-657e-4ecb-92bb-8641c7baa836 pinned-images=3 runtime-only-credentials loopback-only
PASS bucket file-quarantine: private limit=52428800 mimeTypes=9
PASS bucket uploads: private limit=52428800 mimeTypes=9
PASS bucket shared-resources: private limit=52428800 mimeTypes=9
PASS bucket student-photos: private limit=52428800 mimeTypes=9
PASS bucket file-staging: private limit=52428800 mimeTypes=9
PASS bucket file-promoted: private limit=52428800 mimeTypes=9
PASS bucket issued-documents: private limit=52428800 mimeTypes=9
PASS probe file-quarantine: existing-object public read refused HTTP 400
PASS probe file-quarantine: mime refused HTTP 400
PASS probe file-quarantine: oversize refused HTTP 400 bytes=52428801
PASS cleanup file-quarantine: probe objects absent
PASS probe uploads: existing-object public read refused HTTP 400
PASS probe uploads: mime refused HTTP 400
PASS probe uploads: oversize refused HTTP 400 bytes=52428801
PASS cleanup uploads: probe objects absent
PASS probe shared-resources: existing-object public read refused HTTP 400
PASS probe shared-resources: mime refused HTTP 400
PASS probe shared-resources: oversize refused HTTP 400 bytes=52428801
PASS cleanup shared-resources: probe objects absent
PASS probe student-photos: existing-object public read refused HTTP 400
PASS probe student-photos: mime refused HTTP 400
PASS probe student-photos: oversize refused HTTP 400 bytes=52428801
PASS cleanup student-photos: probe objects absent
PASS probe file-staging: existing-object public read refused HTTP 400
PASS probe file-staging: mime refused HTTP 400
PASS probe file-staging: oversize refused HTTP 400 bytes=52428801
PASS cleanup file-staging: probe objects absent
PASS probe file-promoted: existing-object public read refused HTTP 400
PASS probe file-promoted: mime refused HTTP 400
PASS probe file-promoted: oversize refused HTTP 400 bytes=52428801
PASS cleanup file-promoted: probe objects absent
PASS probe issued-documents: existing-object public read refused HTTP 400
PASS probe issued-documents: mime refused HTTP 400
PASS probe issued-documents: oversize refused HTTP 400 bytes=52428801
PASS cleanup issued-documents: probe objects absent
PASS bootstrap: buckets=7 created=7 probes=21
PASS real-storage run=1 exit=0
PASS bucket file-quarantine: private limit=52428800 mimeTypes=9
PASS bucket uploads: private limit=52428800 mimeTypes=9
PASS bucket shared-resources: private limit=52428800 mimeTypes=9
PASS bucket student-photos: private limit=52428800 mimeTypes=9
PASS bucket file-staging: private limit=52428800 mimeTypes=9
PASS bucket file-promoted: private limit=52428800 mimeTypes=9
PASS bucket issued-documents: private limit=52428800 mimeTypes=9
PASS probe file-quarantine: existing-object public read refused HTTP 400
PASS probe file-quarantine: mime refused HTTP 400
PASS probe file-quarantine: oversize refused HTTP 400 bytes=52428801
PASS cleanup file-quarantine: probe objects absent
PASS probe uploads: existing-object public read refused HTTP 400
PASS probe uploads: mime refused HTTP 400
PASS probe uploads: oversize refused HTTP 400 bytes=52428801
PASS cleanup uploads: probe objects absent
PASS probe shared-resources: existing-object public read refused HTTP 400
PASS probe shared-resources: mime refused HTTP 400
PASS probe shared-resources: oversize refused HTTP 400 bytes=52428801
PASS cleanup shared-resources: probe objects absent
PASS probe student-photos: existing-object public read refused HTTP 400
PASS probe student-photos: mime refused HTTP 400
PASS probe student-photos: oversize refused HTTP 400 bytes=52428801
PASS cleanup student-photos: probe objects absent
PASS probe file-staging: existing-object public read refused HTTP 400
PASS probe file-staging: mime refused HTTP 400
PASS probe file-staging: oversize refused HTTP 400 bytes=52428801
PASS cleanup file-staging: probe objects absent
PASS probe file-promoted: existing-object public read refused HTTP 400
PASS probe file-promoted: mime refused HTTP 400
PASS probe file-promoted: oversize refused HTTP 400 bytes=52428801
PASS cleanup file-promoted: probe objects absent
PASS probe issued-documents: existing-object public read refused HTTP 400
PASS probe issued-documents: mime refused HTTP 400
PASS probe issued-documents: oversize refused HTTP 400 bytes=52428801
PASS cleanup issued-documents: probe objects absent
PASS bootstrap: buckets=7 created=0 probes=21
PASS real-storage run=2 exit=0
PASS isolation cleanup: project containers=0 volumes=0 networks=0
bucket-compose-proof exit=0
```

## Executable input fingerprints

Command: `shasum -a 256` on the eight executable inputs listed below.

```text
7d3d8b73b1aad6a78f5913f624ffe8f2c97a3a9d6e24d85f64fdb576cdc9247a  scripts/bootstrap-file-buckets.mjs
e7b770f3839cc81b18245acd944b327d95a3990a44c67b80d6f802642ac0eac2  scripts/file-bucket-plan.mjs
0fd5031a5522f2b178b63617325bec00b34d7fa1881c07facca362b4f441dadc  scripts/run-file-bucket-bootstrap-proof.mjs
3a7c7f13fa6f51101291692044c9b0a1e6ee88604c436e4122f2d73cfc7c6ba0  deploy/selfhost/tests/file-bucket-bootstrap.test.mjs
b4b3035d790d9da128938ec4597574c0c3cbf713fe2b6854c6e4180bb18e7e46  deploy/selfhost/tests/file-buckets.compose.yml
e27801814bf3effaf5b0913e0d2395718de23d80dae41481ab239f77045de623  backend/src/files/file-bucket-policy.helper.ts
d7ae06b9f7a484035777213b465f1b151ccd2bfb82a81ab99b0694e8aeba5597  backend/src/files/lifecycle/file-lifecycle-policy.ts
7be42fdd0079b81a4572051cdccac4c56348308ec82a66fe808e3c2d6711d9c3  scripts/ci-local-gates.sh
```

## Actual restored unit-suite output

Command:
`node --test --test-concurrency=2 deploy/selfhost/tests/file-bucket-bootstrap.test.mjs; rc=$?; printf 'bucket-unit-restored exit=%s\n' "$rc"; exit "$rc"`

```text
✔ source projection enumerates all seven lifecycle buckets, exact ceiling and safe MIME union (60.049875ms)
✔ constant projection evaluates data and rejects execution, syntax errors and absent constants (111.656167ms)
✔ MIME union deduplicates and sorts without broadening category authority (0.727416ms)
✔ planning creates only missing buckets and leaves matching metadata untouched (0.329166ms)
✔ planning refuses public known and unknown buckets and missing privacy metadata (0.433917ms)
✔ planning refuses mis-sized, unlimited, MIME-drifted and duplicate inventories (0.274416ms)
✔ catalogue fails closed on missing quarantine, public, duplicate and invalid bucket names (0.1195ms)
✔ catalogue rejects wildcard, denied, empty MIME lists and unsafe ceilings (0.114ms)
✔ endpoint permits explicit hosted Storage path and loopback, refuses unsafe transports and URL credentials (0.395833ms)
✔ bootstrap creates, reads back, probes actual existing bytes and is idempotent on rerun (40.75925ms)
✔ missing credential fails before any request (0.268542ms)
✔ gateway-prefixed endpoint keeps provider-relative signed uploads under storage/v1 (57.612958ms)
✔ read-back mismatch cannot be a success (0.357458ms)
✔ a bucket missing from the final inventory cannot be a success (0.268ms)
✔ public access to the existing control object is a failure, with cleanup (0.660208ms)
✔ accepting disallowed MIME or oversize uploads cannot pass, with cleanup (1.229625ms)
✔ auth errors and unrelated provider errors are not size or MIME refusal proof (1.6085ms)
✔ missing control upload cannot yield a vacuous public-read success (17.518958ms)
✔ signed capability may not send bytes or credentials to another origin or path (1.804875ms)
✔ cleanup failure is fatal, not a green receipt (0.724ms)
✔ successful delete response without actual object removal is a failure (0.762167ms)
✔ CLI exits non-zero without runtime credentials and prints names only (1489.626ms)
✔ network exception details containing credentials are withheld (0.309208ms)
ℹ tests 23
ℹ suites 0
ℹ pass 23
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 3141.980708
bucket-unit-restored exit=0
```

## Mutation and negative controls

Temporarily replacing the inventory privacy predicate with an always-false
predicate made the public/unknown-bucket test fail. Command:
`node --test --test-concurrency=2 --test-name-pattern='planning refuses public' deploy/selfhost/tests/file-bucket-bootstrap.test.mjs`.
Observed output: `AssertionError [ERR_ASSERTION]: Missing expected exception.`
and `bucket-mutation-privacy-guard-removed exit=1`. The predicate was restored
before the passing suite above. The new test file asserts executable planning
and bootstrap behaviour, not merely source spelling.

The gateway-prefix test also failed with `Error: Unsafe signed upload response`
before resolving provider-relative `/object/` capabilities against the Storage
API base rather than the site root. It passes in the restored suite above.

## Same-shape sweep and documentation reconciliation

- backend/src/files/file-bucket-policy.helper.ts: quarantine now participates in
  the shared private catalogue and privacy checks.
- backend/src/files/lifecycle/file-lifecycle-policy.ts: replace the stale
  provisioning-open-question comment with the script/runbook reference.
- backend/src/files/file-object-store.port.ts:13,15,17 and lifecycle policy:38:
  the staging, promoted, issued and quarantine constants agree with the complete
  catalogue; no remaining lifecycle bucket-name discrepancy was found.
- docs/ops/RUNBOOKS/FILE_BUCKET_PROVISIONING.md: replace manual-only two-bucket
  instructions with the complete catalogue, runtime environment, exact local,
  hosted and self-host commands, expected output and failure/cleanup steps.
- deploy/selfhost/README.md: add bring-up step 7 after core/gateway/tunnel
  health.
- docs/ops/SELFHOST_RUNBOOK.md: distinguish logical buckets from the R2 backing
  bucket, add provisioning and correct stale claims that the files are not on
  dev or that no local bucket rehearsal exists.
- docs/architecture/specs/API_DESIGN_SPEC.md: add a private provisioning row;
  per-purpose limits and activation authority remain unchanged.

## Verification scope

The task self-check was run: bounded unit/Jest suites, mutation/restoration,
changed-source ESLint, formatting, shell syntax, diff hygiene, spec
traceability, tenancy, behavioural-proof, ratchet-maintenance, gate-floor and
OpenAPI checks. Backend type checking returned `backend-typecheck exit=0`. No
service, controller, portal or Flutter source is changed; their size caps are
not applicable. No DTO/controller wire schema changed or generated projection
was hand-edited. The canonical freshness check owns its isolated deterministic
build/export; local proofs do not confer canonical full-suite convergence.

Full backend/portal/Flutter suites and the complete CI mirror: NOT RUN
(orchestrator). Hosted bootstrap, historic public URL inventory, production
activation and application cleanup/state-machine receipts under an enabling
profile remain deployment-day owner actions, not performed here. The hosted
command and its verification are in the provisioning runbook.
