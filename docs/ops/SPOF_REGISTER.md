# Single points of failure: register for the first hosted release

Status: DRAFT for the owner. Written 2026-12-08 from the repository at the head of `dev`
(`36043c8b9b`). Nothing here has been rehearsed. Production concern #149.

How to read it. Each row says what fails, how the operator would find out today, the
recovery step that exists today (a path in this repository, or "none"), and the decision the
owner has to take. Every decision is `PENDING OWNER`. This file records the options the
existing owner packets already list; it does not choose for the owner. A recovery step that
needs tooling that does not exist says `NOT YET POSSIBLE`.

## 0. Which topology this register assumes

The production host is not decided (`docs/product/owner-decisions/LB-28-HOSTING.md`, status
OPEN; `docs/ops/LAUNCH_PACKET.md` row 1). The rows below assume path (a), the one the launch
packet recommends: one Vercel Pro team (portal, marketing, backend) plus one Supabase Pro
project, with the domain and DNS on Cloudflare (`LAUNCH_PACKET.md` rows 1, 6, 7, 14, 16, 19).
Path (b), one self-hosted VM, is covered in section 3 because it concentrates more points of
failure in one machine. Costs, lead times and which options were recommended are in the launch
packet and are not repeated here.

The first release profile is the web portal for one school, with staff only, manual
settlement, no uploads, no messaging and no payment provider
(`docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md`, list C "Disabled in this profile";
rows for payment providers, files, messaging and guardian link are named there). That
narrows what can fail on day one, and each row says so where it matters.

## 1. Register

| Id | Single point | What fails when it fails | Detection today | Recovery step that exists today | Decision |
|---|---|---|---|---|---|
| SPOF-01 | One Supabase project (database, sign-in service, object storage) | Every request. Sign-in, every read and write, the audit chain and the job queue all live in the one database. A paused or removed project already broke the backup job once: `pg_dump` has answered `ENOTFOUND` since 2026-09-12 (`docs/product/owner-decisions/OWNER-OPS-001.md` "Facts") | `GET /api/v1/health/detailed` names the database state (`backend/src/common/health.controller.ts:50`) but nothing calls it on a schedule: the uptime monitor and phone alert are owner purchases not yet made (`LAUNCH_PACKET.md` row 26). `GET /api/v1/health` does not touch the database (`SELFHOST_RUNBOOK.md:214`) | Generic checklist: `docs/ops/RUNBOOKS/DATABASE_DOWN.md`. Restore: `docs/ops/RUNBOOKS/BACKUP_RESTORE.md`. Hosted restore into a fresh project has not been done and has no drill (`NOT YET POSSIBLE` as a rehearsed step) | PENDING OWNER: accept one project and a 24-hour recovery point for the first cohort (OWNER-OPS-001 option A), or add point-in-time recovery at an extra monthly cost (option C). The packet status is OPEN |
| SPOF-02 | One Vercel team: backend, portal, marketing and the ten scheduled jobs | The API, the portal and every cron. A billing block or a spend pause takes production offline (`LAUNCH_PACKET.md` row 15). An instant rollback does not roll back crons (OWNER-OPS-001 "Facts", ADR-002) | Vercel deployment status by hand. `.github/workflows/post-deploy-smoke.yml` exists, but hosted Actions minutes are exhausted (`docs/ops/LOCAL_ACTIONS_RUNNER.md:5`), so whether it can run is unverified | `docs/runbooks/deployment-rollback.md` (not reviewed for this register). Moving the whole service to another host: path (b) is a draft, never executed (`docs/ops/SELFHOST_RUNBOOK.md:3`). `docs/ops/RUNBOOKS/DNS_CUTOVER.md` covers the DNS half only | PENDING OWNER: accept one host account for the first cohort, or choose path (b) or (c) of LB-28. The packet status is OPEN |
| SPOF-03 | One operator (the owner) | Everything that needs a human: on-call, incident response, every approval, every key. `docs/incident-response.md:294-303` holds placeholder contacts. The two-person key rotation cannot complete with one person: the approver must differ from the requester (`backend/src/auth/security-key-rotation.service.ts:22-26`) | None. Nobody is told when the operator is unavailable | None written. `NOT YET POSSIBLE`: a second operator, a deputy or an escrow of credentials does not exist in the repository | PENDING OWNER: solo on-call in school hours with paper dual-running (OWNER-OPS-001 option A), add a second responder (option B), or add point-in-time recovery (option C). Also: who holds a sealed copy of the credentials if the owner is lost (no packet covers it) |
| SPOF-04 | One registrar and DNS account (Cloudflare, with the zone and role mailboxes) | The domain stops resolving, mail authentication records vanish, and the portal origin changes, which logs everyone out (the cookie is host-bound: `backend/src/auth/bff-http-policy.helper.ts:6`). `LAUNCH_PACKET.md` row 6 says there is no repository record that the domain was bought | Registrar expiry mail only. Nothing in the repository checks DNS or certificate expiry | `docs/ops/RUNBOOKS/DNS_CUTOVER.md`. The restore of a lost registrar account is `NOT YET POSSIBLE` (provider support only) | PENDING OWNER: confirm the domain purchase, DNSSEC, registrar lock and auto-renew, and a passkey or hardware-key sign-in with a second factor on the account (`LAUNCH_PACKET.md` row 6). The domain choice is recorded as Option A in `OWNER_DECISIONS_2026-10-07.md` while the LB-29 packet still reads OPEN: one of them is stale |
| SPOF-05 | One mail provider (Resend) and the sign-in mailer | Invitations, recovery and verification mail. Without mail a new account cannot be set up and a locked-out user cannot recover. Which component sends in production is not settled by the code (see `RUNBOOKS/MAIL_PROVIDER_OUTAGE.md` section 1) | The outbox age signal `COMM-SIG-OUTBOX-AGE` is catalogued (`docs/ops/RUNBOOKS/COMMUNICATION_OUTBOX.md`); it pages nobody. Provider dashboards by hand | `docs/ops/RUNBOOKS/MAIL_PROVIDER_OUTAGE.md`. A second provider: `NOT YET POSSIBLE`, the code names Resend as the single provider (`backend/src/communication/email/email-resend-transport.helper.ts:1-3`) | PENDING OWNER: accept one provider (OWNER-PROVIDER-001 option A, status OPEN) or fund a second. Also the Resend plan (the free tier caps at 100 mails a day, `LAUNCH_PACKET.md` row 27) |
| SPOF-06 | One payment provider per rail | None on day one: the first profile has no payment provider and settles manually (`FIRST_SCHOOL_PORTAL_V1.md` list C). When a rail is enabled it is a single point for that rail: mobile money, card, each with its own callback and allowlist | Not applicable until a rail is enabled. For M-Pesa: `docs/runbooks/mpesa-failures.md` | `docs/ops/RUNBOOKS/MPESA_ALLOWLIST_ROTATION.md` for one rail. None for any other rail | PENDING OWNER: per rail, at the amendment that enables it (`LAUNCH_PACKET.md` rows 39-45). Nothing to decide for the first cohort except confirming that no rail is enabled |
| SPOF-07 | Release-signing keys and their holder | Cannot enable, narrow or restore a release profile. The emergency disable can be switched on without a key but only a signed activation switches it off (`backend/src/release-control/release-control-transition.helper.ts:81-129`). The keys do not exist yet (`OWNER-RELEASE-001.md`, status line) | None | `docs/incident-response.md:242-277` describes the intended recovery. The tooling to sign and admit a manifest outside tests is `NOT YET POSSIBLE` until the key ceremony has happened | PENDING OWNER: three owner actions remain under OWNER-RELEASE-001 (hardware tokens or key service, the offline ceremony, and one receipt per step). ADR-007 stays Proposed |
| SPOF-08 | The backup decryption key (the age identity of the hosted workflow, or `BP_BACKUP_KEY_FILE` on self-host) | Every encrypted backup becomes unreadable if the key is lost; every backup is readable by whoever steals the key. No procedure re-encrypts or retires old archives (`docs/ops/RUNBOOKS/PERSONAL_DATA_BREACH.md`, GAP 2) | None | None. The workflow comment says the identity is held offline by the owner (`.github/workflows/backup-database.yml:92-95`); a second copy and its location are not recorded | PENDING OWNER: where the second copy of the key lives and who can reach it |
| SPOF-09 | Root application secrets (`ENCRYPTION_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `EVENT_FEED_CURSOR_SECRET`, the session keys) held only in the host's secret store | Loss of `ENCRYPTION_KEY` makes stored gateway credentials and the digest purposes unreadable. Leak of the service-role key bypasses row-level security (CLAUDE.md rule 8) | The backend refuses to boot when one is missing (`backend/src/app-env-validation.ts:22-27`). No leak detection | `docs/ops/RUNBOOKS/KEY_ROTATION.md`. The re-encryption tool for `ENCRYPTION_KEY` does not exist: `NOT YET POSSIBLE` | PENDING OWNER: carry out the custody decision already recorded (OPS-KEYS-001-CUSTODY, DECIDED, AMENDED J-C14, `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`): `ENCRYPTION_KEY` in the password manager and one sealed offline copy before first use. Nothing in the repository shows it was done. The rotation ceremony for `ENCRYPTION_KEY` stays open (`backend/src/common/encryption-envelope-codec.helper.ts:23-25`) |
| SPOF-10 | The local CI machine (the owner's Mac as the self-hosted runner) and the one GitHub account | No verified merge, no verified deploy. The backup workflow runs on a GitHub-hosted runner by design (`.github/workflows/backup-database.yml:15-17`), so exhausted hosted minutes stop the only hosted backup. Sleep or a crash stops CI (`docs/ops/LOCAL_ACTIONS_RUNNER.md:1-8`) | A red or absent check on a pull request. No alert | `docs/ops/LOCAL_ACTIONS_RUNNER.md`. A second runner host: `NOT YET POSSIBLE` (none described) | PENDING OWNER: the Actions budget and plan (`LAUNCH_PACKET.md` rows 11 and 12), and whether the nightly backup moves off GitHub-hosted minutes |
| SPOF-11 | Detection itself: no alert reaches a person | A failure is found only when someone reads a log or a school calls. The audit-integrity page, the job failure report and the crash reports exist in code but no route delivers them (`docs/ops/RUNBOOKS/PERSONAL_DATA_BREACH.md` GAP 1 and GAP 3) | This is the gap | None. `NOT YET POSSIBLE`: paging channel and on-call owner are open (`OWNER-OPS-001`) | PENDING OWNER: the paging channel (Pushover and Checkly are the recorded choice, `LAUNCH_PACKET.md` row 26) |
| SPOF-12 | App-store signing keys and developer accounts (release 2) | Cannot ship or update a native app. A lost upload keystore is a permanent loss of the app identity (`docs/OWNER_STORE_SUBMISSION_RUNBOOK.md:1-15`) | None | None | PENDING OWNER: custody of the keystore in two places (`LAUNCH_PACKET.md` row 49). Out of scope for the first web release |

## 2. Dependencies between rows

- SPOF-10 (GitHub-hosted minutes) controls whether SPOF-08's backup exists at all. A backup
  that does not run looks the same as a backup nobody checked, because SPOF-11 means nothing
  reports it. The recovery receipt in the repository is the synthetic one of 2026-11-28
  (`docs/ops/recovery-rehearsals/2026-11-28-local-synthetic-backup-restore.json`:
  `realArtifact: false`, empty artifact digest, no signal reference). It proves the drill
  script, not a real restore.
- SPOF-03 sits behind every other row: each recovery above is performed by the same person.
- SPOF-04 and SPOF-05 share one account in the recorded plan (the zone carries the mail
  authentication records, `LAUNCH_PACKET.md` row 7), so one lost account removes both the
  domain and the sender identity.

## 3. Path (b) differences (one self-hosted VM)

Only if the owner chooses path (b). `docs/ops/SELFHOST_RUNBOOK.md` is a draft that has not been
executed (its first lines say so).

| Id | Single point | Note |
|---|---|---|
| SPOF-B1 | The one VM runs the database, sign-in, storage, backend, proxy and tunnel | Backups go to two offsite targets by script (`deploy/selfhost/backup/pg-dump-hourly.sh:11-12`), retention 7 local archives (`deploy/selfhost/backup/nightly-backup.sh:20`) |
| SPOF-B2 | The scheduled-job script refuses to run in a restricted runtime | `backend/src/cli/run-cron.ts:47-52` returns exit 1 for every job, and `deploy/selfhost/crontab.example` names only six jobs, one of which no longer exists. See `RUNBOOKS/CRON_FAILURE.md` |
| SPOF-B3 | One Cloudflare account for the tunnel, DNS and object storage | Same account concentration as SPOF-04 |

## 4. Open items found while writing this register

1. `docs/product/owner-decisions/OWNER-OPS-001.md` says the backup workflow uploads an
   unencrypted dump. The workflow now encrypts to an age public key and refuses to upload
   without one (`.github/workflows/backup-database.yml:92-127`). The packet fact is stale.
2. The hosted backup path has no restore drill. The only drill (`deploy/selfhost/backup/restore-drill.sh`)
   reads the self-host archive format, not the hosted `.sql.gz.age` artifact.
3. Whether the audit-integrity job runs in a restricted runtime is unverified
   (`RUNBOOKS/CRON_FAILURE.md` section 2).
