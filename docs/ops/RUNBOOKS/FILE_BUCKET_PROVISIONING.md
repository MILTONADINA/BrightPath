# File bucket provisioning (INV-STORAGE-003, INV-STORAGE-010, INV-STORAGE-030)

Status: deployed-target provisioning remains OWNER ACTION, not performed here.
The isolated local rehearsal is recorded in
`docs/evidence/deploy-a7-bucket-bootstrap-20261208.md`. Repository evidence is
`FIXED_NOT_LIVE`, not deployment approval. File operations stay disabled
(`FILE_OPERATIONS_ENABLED = false`, OWNER-FILE-001) until this runbook and the
enabling profile are both complete.

## Why

Supabase signed upload URLs (`createSignedUploadUrl`) have a provider-fixed
lifetime of about 2 h that the backend cannot shorten. The 600 s reservation
window therefore does NOT bound what a capability holder can write. The backend
now:

- discloses the provider's real capability expiry (`capability.expires_at`,
  legacy `expiresIn`) instead of the reservation expiry;
- refuses at confirm any object whose provider creation time is unknown or
  outside the reservation window;
- has the files cleanup run move a RESERVED object to EXPIRED once every
  reservation for it expired more than `ABANDONED_RESERVATION_GRACE_SECONDS` ago
  (provider lifetime + 10 min), after which the same cleanup purges its
  quarantine bytes.

Between issue and confirm, only the provider bucket limits constrain an upload:
the per-purpose size and type policy is applied at confirm. The buckets must
therefore enforce a ceiling themselves.

## Required bucket configuration

Run `scripts/bootstrap-file-buckets.mjs` through the supported Storage API
(never write `storage.buckets` directly, INV-STORAGE-003).
`supabase/config.toml` is generated and is not the place for it.

Source reconciliation: backend policy wins over this runbook's former two-bucket
table. `backend/src/files/file-bucket-policy.helper.ts` names the complete
private catalogue, including legacy, promoted and issued-document buckets. Its
missing quarantine entry has been added to agree with
`backend/src/files/lifecycle/file-lifecycle-policy.ts:FILE_QUARANTINE_BUCKET`.
The lifecycle `FILE_MAX_EXPECTED_BYTES` sets the ceiling; the DTO's
`ALLOWED_MIME_TYPES` supplies the deduplicated union, with `DENIED_MIME_TYPES`
excluded. The script reads these TypeScript constant expressions without
executing backend modules. Unsupported expressions fail closed for review.

| Bucket             | public | file_size_limit                              | allowed_mime_types                                                         |
| ------------------ | ------ | -------------------------------------------- | -------------------------------------------------------------------------- |
| `file-quarantine`  | false  | 52428800 (50 MiB, `FILE_MAX_EXPECTED_BYTES`) | union of `ALLOWED_MIME_TYPES` in `backend/src/files/dto/upload-url.dto.ts` |
| `file-staging`     | false  | 52428800 (50 MiB)                            | same union                                                                 |
| `file-promoted`    | false  | 52428800 (50 MiB)                            | same union                                                                 |
| `issued-documents` | false  | 52428800 (50 MiB)                            | same union                                                                 |
| `uploads`          | false  | 52428800 (50 MiB)                            | same union                                                                 |
| `shared-resources` | false  | 52428800 (50 MiB)                            | same union                                                                 |
| `student-photos`   | false  | 52428800 (50 MiB)                            | same union                                                                 |

The union at the time of writing is: `application/pdf`, `image/jpeg`,
`image/png`, `image/webp`, `image/gif`, `application/msword`,
`application/vnd.openxmlformats-officedocument.wordprocessingml.document`,
`application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`,
`application/vnd.openxmlformats-officedocument.presentationml.presentation`.
Never add a type in `DENIED_MIME_TYPES`. Re-derive the union from source when
the policy changes; this table is not authoritative over the code.

A bucket cannot enforce a per-purpose limit; the per-purpose size and type
checks remain at reserve and confirm.

## Local rehearsal (no hosted account or existing stack)

Prerequisites: repository checkout, its prepared workspace dependencies, Node.js
20 or newer, Docker Engine and Docker Compose. From the repository root:

```sh
docker info --format '{{.ServerVersion}}'
docker compose version
node --test --test-concurrency=2 deploy/selfhost/tests/file-bucket-bootstrap.test.mjs
node scripts/run-file-bucket-bootstrap-proof.mjs
```

The runner creates its own `bp-job-buckets-<random UUID>` Compose project from
`deploy/selfhost/tests/file-buckets.compose.yml`, pins the same db/rest/storage
images as the self-host stack, uses fresh project-scoped volumes and publishes
only a random loopback Storage port. It never reads `.env`, never touches
`bp-v1-20261120` or `bp-v1b-20261127`, and applies no application migrations.
Storage initializes its own provider schema on the empty disposable database.
Credentials are generated in memory, passed through runtime environment, never
written, and redacted from child output as defense in depth. Container logging
is off so signed capabilities cannot enter container logs.

Expected final receipts, all with process exit 0:

```text
PASS bootstrap: buckets=7 created=7 probes=21
PASS real-storage run=1 exit=0
PASS bootstrap: buckets=7 created=0 probes=21
PASS real-storage run=2 exit=0
PASS isolation cleanup: project containers=0 volumes=0 networks=0
```

Every bucket also prints a private/size/MIME-count read-back and three refusal
receipts. The current image reports HTTP 400 for all three refusals, including
the 52428801-byte upload; provider status may differ on hosted Storage, so the
script checks the size/MIME error reason as well as status. It verifies an
authenticated one-byte control read before testing the public URL. Both signed
negative uploads use fresh one-purpose paths, not service-role uploads that
might bypass restrictions. All three probe paths are deleted and their absence
checked even when a probe fails. No bucket or existing object is deleted.

If Docker/image startup fails, fix Docker availability or the pinned image
access and rerun; do not substitute the shared stacks. Do not print Docker
config, environment or raw Storage logs: they may contain credentials or
capabilities. A failed cleanup prints the exact random project identity; retry
only that project's cleanup (substitute that printed identity):

```sh
docker compose --env-file /dev/null --project-name '<printed bp-job-buckets-UUID>' \
  --file deploy/selfhost/tests/file-buckets.compose.yml down --volumes --remove-orphans
```

That recovery command requires the runner's runtime-only environment names; if
those are no longer available, set fresh disposable values through an
owner-controlled environment injector for `BP_BUCKET_PROOF_DB_PASSWORD`,
`BP_BUCKET_PROOF_JWT_SECRET`, `BP_BUCKET_PROOF_ANON_KEY` and
`BP_BUCKET_PROOF_SERVICE_KEY`. They are only needed to satisfy Compose
interpolation for teardown, not to authenticate to the discarded services. Never
recover by stopping containers by name pattern or using global prune.

## Deployment-day command (hosted Supabase)

This step is NOT executed by the local rehearsal. Obtain owner authorization for
the exact target project first. On a trusted operations workstation with the
checkout and dependencies, have the owner's secret manager inject
`SUPABASE_SERVICE_ROLE_KEY` into the process environment. Use the project's
Storage-compatible service-role credential, not an end-user or anonymous key. Do
not put its value on the command line, in a file, in shell history, or in a
browser. Disable shell tracing; never run `env`, `printenv` or `docker inspect`
to discover the value. Replace only the public project reference below:

```sh
set +x
: "${SUPABASE_SERVICE_ROLE_KEY:?Inject SUPABASE_SERVICE_ROLE_KEY through the secret manager}"
STORAGE_URL='https://<project-ref>.supabase.co/storage/v1' node scripts/bootstrap-file-buckets.mjs
```

`STORAGE_URL` is the Storage API base, including `/storage/v1` for hosted
Supabase or the self-host gateway, but no query, fragment or URL credentials.
HTTPS is required except for direct loopback rehearsals. Redirects fail closed.
The first empty-project run must end
`PASS bootstrap: buckets=7 created=7 probes=21`; an immediate rerun must end
`PASS bootstrap: buckets=7 created=0 probes=21`. Partially provisioned private
projects may create fewer buckets. Save only the script's credential-free output
plus exit code in the owner's target receipt. Re-run after Storage upgrades or
catalogue changes and before enabling files.

For self-host bring-up, run the same command from the trusted workstation after
the core, gateway and tunnel are healthy, replacing only `STORAGE_URL`:

```sh
STORAGE_URL='https://<owner-domain>/storage/v1' node scripts/bootstrap-file-buckets.mjs
```

For the file backend on Docker Desktop for Mac, select `STORAGE_DATA_VOLUME=storage-data`
before creating Storage. The bootstrap control upload/read is the data-mount
preflight: an upload failure names the extended-attribute prerequisite and the
named-volume remedy, without disclosing provider bodies. See the self-host README's
Storage data volumes and Backup sections for source switching and xattr-preserving
backup/restore; copying a host folder does not back up a named volume.

Use the service credential for that exact self-host target, injected by the
owner's secret manager. This does not require Node.js or a public Storage port
on the VM. See `deploy/selfhost/README.md`, bring-up step 7.

## Failure handling (all failures exit non-zero)

- Missing credential or invalid endpoint: correct the environment names/endpoint
  through the secret manager; never echo the credential. No request is made for
  a missing credential.
- Existing public/unclassified bucket: stop, keep files disabled and quarantine
  the target. The inventory includes unknown buckets; a public unknown bucket
  also fails. An unknown private bucket is left untouched, not certified for
  size/type. Follow the owner-authorized Storage API privacy remediation and
  recheck historical public objects under `docs/OWNER_ACTIONS.md`, section 4.
- Configuration drift (limit/MIME/name), missing-after-create or read-back
  mismatch: stop; compare the exact backend policy to target metadata using
  supported Storage administration. Never silently widen types or lower a
  ceiling on populated buckets. Owner-review a compatible correction, then
  rerun. The bootstrap deliberately creates missing buckets but never updates
  existing bucket configuration or upserts an existing object.
- HTTP/auth/network/timeout or an unexpected refusal reason: stop, check target
  access/provider availability privately, and rerun. Authentication failure is
  not a successful MIME/size probe. Provider bodies and signed URLs are
  withheld.
- Public bytes, accepted bad MIME/oversize bytes or cleanup failure: stop,
  retain the output and keep file operations disabled. Remove only this run's
  `bootstrap-probe/<UUID>/` objects through owner-authorized Storage tooling if
  retrying cleanup is necessary; investigate the failed boundary before rerun.
  Process termination or host loss cannot execute a `finally` block: inventory
  that reserved probe prefix for remnants before the next receipt.

## Verification receipts (owner)

1. Successful script output for every catalogue bucket, bound to the target,
   policy revision and process exit 0. The script compares the exact read-back
   MIME list to the source union (the receipt prints its count).
2. A signed upload of a disallowed type and of a 50 MiB + 1 byte object to each
   bucket is refused by the provider, and an existing object's public URL is
   refused. An immediate rerun creates zero buckets and passes again.
3. With files enabled in a non-production profile: a RESERVED object whose
   reservation expired more than the grace period ago reaches EXPIRED and then
   PURGED through the cleanup cron.

## Residual exposure to disclose

Until each receipt exists, a holder of an issued capability may write up to the
bucket ceiling to its server-chosen path for about 2 h, including after the
reservation expires; such bytes are never confirmed and are retired by cleanup.
The FR-003 issuance route (`/files` reservations, `file-staging`) still reports
only the reservation expiry; adding the capability expiry there is a public
contract change that is pending.
