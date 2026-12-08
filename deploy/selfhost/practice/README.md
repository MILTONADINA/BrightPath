# Practice stack: production mode with a throwaway release root (evidence only)

PRACTICE ONLY. Nothing here is a deployment, a key ceremony, an owner receipt or
release approval. ADR-007 BR-16: "Staging bytes, test keys, local evidence and
this document never satisfy any step." TRUST-R2 item 4 limits disposable keys to
stacks that no production or pilot boot policy trusts. RELEASE-AUTH-AC-012 is
untouched.

| File                                     | What it does                                                                                                                                                                                                                                                                                                                                                |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `gen-practice-release-root.mjs`          | Writes a production-format release root for one practice target: boot policy, root-signed boot-installation receipt, signed artifact manifest, build-provenance file, the signed DISABLED-cohort profile and its refused variants, and the labelled SQL stand-in for admission evidence only. Three throwaway Ed25519 keys live only in the process memory. |
| `../docker-compose.practice-release.yml` | Tracked overlay: boots the backend image with `NODE_ENV=production` and those inputs. Use it with the base file only, never with the staging overlay.                                                                                                                                                                                                       |
| `signin-practice.mjs`                    | Signs the synthetic principals in while the stack still runs its development seeding phase, and keeps the sessions (mode 600, outside any git tree) for the production-mode run.                                                                                                                                                                            |
| `practice-probe.mjs`                     | One pass of HTTP requests; prints status and registered code per request, never a credential.                                                                                                                                                                                                                                                               |

## What marks a stack as practice

The backend accepts practice material only when all of these hold
(`backend/src/release-authority/practice-release-stack.helper.ts`, called by the
production loader after the boot policy verifies):

- every key id, the key-registry root, the recovery root and every
  deployment-target environment of the policy starts with `practice-`, and every
  target is `SELF_HOSTED` (otherwise `PRACTICE_POLICY_MIXED`);
- the runtime carries
  `BRIGHTPATH_RELEASE_PRACTICE_STACK=practice-evidence-only-never-ac-012`
  exactly (absent: `PRACTICE_STACK_NOT_MARKED`; any other value:
  `PRACTICE_STACK_MARKER_INVALID`);
- the runtime is not on Vercel and its own target environment is `practice-*`
  (otherwise `PRACTICE_STACK_MARKER_OUTSIDE_PRACTICE_TARGET`);
- a marked runtime refuses every non-practice policy
  (`PRACTICE_STACK_REFUSES_NON_PRACTICE_POLICY`).

A real environment name binds no practice target at all
(`DEPLOYMENT_TARGET_NOT_BOUND`). Tests:
`backend/src/release-authority/practice-release-stack.helper.spec.ts` and
`backend/src/release-authority/practice-release-root.spec.ts` (the generator's
own output, refused by a backend that is not marked).

## Sequence (one throwaway compose project of your own)

Prerequisite: this sequence is a boot/refusal rehearsal, not an unattended
release-restricted product stack. Step 1 explicitly uses a development seeding
phase. Step 5 installs DISABLED stand-ins only; it does not enable sign-in.
The hosted-bootstrap integration adds a protected production-mode first-operator
CLI, but does not install the release-control session/context sources or a
practice activation driver. An ENABLED baseline still needs that ingress and
the target-bound receipt. The contract tests supply their authorities inside
the test; copying those doubles into a running stack is not this mechanism.
Stop before provisioning if the objective requires served product journeys.
See the [post-merge rehearsal findings](RELEASE_RESTRICTED_REHEARSAL.md) and
[session evidence](../../../docs/evidence/release-restricted-stack-20261208.md).

1. Build the backend image from the tree under an own tag, and bring the stack
   up in its development seeding phase (base + `docker-compose.staging.yml` +
   your local overlay with your own origin, ports, certs and volumes); run
   `migrate.sh`, `seed.sh` and `seed/e2e-principals.mjs`.
2. `signin-practice.mjs` for the accounts the run needs. In production mode
   sign-in, refresh and logout are the three ADR-007 `PRE_PRINCIPAL` operations
   (`backend/src/common/release-pre-principal-ids.ts`). They are admitted only
   while the target's cohort-free `PUBLICATION` baseline is `ENABLED`, and every
   other route stays refused with the registered 503 (proved against the
   generated practice policy on PostgreSQL by
   `backend/src/release-authority/practice-production-signin.repo-contract.test.ts`). Until
   the owner's written receipt moves that baseline to `ENABLED` nothing signs in,
   so seed-phase accounts are made in the development seeding phase.
3. Generate the root INSIDE the built image, so the verifier and TCB digests are
   measured over the bytes the backend runs:
   `docker run --rm --network none --user node -v <this dir>:/gen:ro -v <out>:/out <image> node /gen/gen-practice-release-root.mjs --backend /app/dist --out /out/root --instance <id> --environment practice-<name> --tenant <uuid> --school <uuid> [--omit <catalogue id>] [--version <n>]`.
   `practice.env` names the container path in `PRACTICE_RELEASE_ROOT`; give
   compose the host path in a later env file. A target that already recorded an
   installation needs a higher `--version` (D-AC12-5). To also write the
   baseline and its response proof, mount `backend/scripts/` read-only (`-v <repo>/backend/scripts:/scripts:ro`)
   and add `--artifact-root /app/dist --response-proof-script /scripts/pre-principal-response-proof.mjs`.
4. Recreate only the backend with base + `docker-compose.practice-release.yml` +
   your local overlay and the env files (`practice.env` last but one). Export
   the marker in that shell only for a marked boot.
5. Apply `standin-good.sql` to the practice database, then
   `standin-unsigned.sql`, `standin-tampered.sql`, `standin-expired.sql` and
   `standin-wrong-key.sql` in that order: each one leaves its cohort DISABLED.
   No ENABLED baseline exists without the owner's receipt, so no cohort may be
   staged (ADR-007 T3/T5). Every row says it is a practice stand-in, not an
   owner act (OPEN-8).
6. Tear down: `docker compose down -v` for your own project, then delete the
   sessions file, the seed-phase staging signing key and the seed credentials.
   The generator never wrote a practice private key.

The recorded run: `docs/evidence/p2-production-mode-practice-run-20261127.md`.

That historical served run is not repeatable under the amended rule. This target
can still demonstrate boot installation/refusals, tenant-data-free liveness, and
registered service refusals. It cannot prove served list-A reads or J01-J13, and
it serves sign-in/refresh/logout only after an owner-receipted `ENABLED` baseline
(`--artifact-root` and `--response-proof-script` make the generator write the
baseline and its response proof: `baseline-profile.json`, `baseline-contract.json`,
`response-proof.json`; the root key holds `RECOVERY_ROOT` and `OWNER_APPROVER`,
ADR-007 D-CP-4). No operator-session source is installed and no key outlives the
generator (docs/evidence/practice-path-to-enabled-20261129.md, items 6 and 7), so
no transition can be driven on a running stack yet. The administrator's leaf-school positive and the
absent-route registered 404 are preserved in explicitly signed TEST
baseline/cohort fixtures; end-to-end service requires an owner-receipted staging
rehearsal, not the SQL stand-in.
