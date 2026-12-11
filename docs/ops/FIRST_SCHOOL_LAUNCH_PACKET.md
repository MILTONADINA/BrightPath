# First-school launch packet: order of work, criteria, rollback and open items

> **Status: DRAFT. Not a release approval.** This packet signs nothing, approves
> nothing, enables no profile and marks no receipt as signed. It assembles what
> the repository already says into one order for the first school. Where the
> repository is silent, the item is marked **OPEN** with the places that were
> searched.
>
> **Measured at:** `dev` `53729fe36c5838325bd446afad8e6e91f66f4bc1` (merge of PR
> #869), on 2026-12-11. Open pull requests #870 to #876 are not merged and are
> not counted as done.
>
> **Companion document.** [LAUNCH_PACKET.md](LAUNCH_PACKET.md) is the earlier
> purchase list (prices read 2026-11-27) for the paid path: Vercel Pro plus
> Supabase Pro. This packet covers the path now in force for engineering: **no
> paid plan, and a host cron as the scheduler**. Both packets mark the same
> legal and account items; this one does not repeat their prices except where
> the unpaid path changes them.

Markers used below:

- **[MILTON SIGNS]**: only the owner, Milton, can complete it. Agents prepare
  the exact command, a one-line statement of what it signs and its digest;
  Milton runs it himself.
- **[PAID PLAN?]**: the step works on a free plan only with a limit that a real
  school may hit, or the provider's terms may require a paid plan. The choice is
  Milton's. This packet does not decide it.
- **OPEN**: a fact or a tool the repository does not have.

## 1. The decisions this packet works under

| Record                                                                                                          | What it says                                                                                                                                                                                                                                                                                               | Status                                                               |
| --------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| [OWNER-2026-11-19-A](../product/owner-decisions/OWNER_DECISIONS_2026-11-19.md#owner-2026-11-19-a)               | Production destination is managed services: hosted Supabase, Vercel for portal, marketing and backend. Self-host stays the proving ground and an option.                                                                                                                                                   | Draft, not signed. **[MILTON SIGNS]** the record.                    |
| [OWNER-2026-11-27-A](../product/owner-decisions/OWNER_DECISIONS_2026-11-19.md#owner-2026-11-27-a)               | Nothing hosted is paid for before the platform is ship-ready. Everything is proven on the local Docker stack. "The hosted steps are launch-packet steps."                                                                                                                                                  | Draft, not signed. **[MILTON SIGNS]** the record.                    |
| Delegated decision of 2026-12-11, section A (recorded outside this repository; delegated, **not owner-signed**) | The scheduler is a host cron calling the scheduled routes over HTTP with the cron secret. No paid Vercel plan is assumed and nothing depends on Vercel cron. At launch: audit seal ON, job drain and comm outbox ON, scheduled staff exits OFF (staff exit by hand with grant revoke plus session revoke). | Delegated decision. Not a signature.                                 |
| [ADR-009](../architecture/ADR/ADR-009-SELF-HOSTED-FREE-TARGET.md)                                               | Self-hosted free target (Oracle A1 plus Cloudflare).                                                                                                                                                                                                                                                       | "Accepted, conditional"; cutover blocked on two owner preconditions. |

The two November records and the December decision fit together: the destination
is managed services, nothing is paid for yet, and the scheduler does not depend
on a Vercel plan. What they leave open is whether a real school may run on the
free plans at all. That is section 3.

## 2. The six launch criteria and how each is measured

The six criteria are the orchestrator's working definition of launch ready (its
status messages of 2026-12-10). They are **not written in the repository** as
one list; this section is their first written form. Each must hold on one frozen
`dev` commit. Results below were measured on `53729fe36c` unless marked.

| #   | Criterion                                          | Measured by (command and the line that means PASS)                                                                                                                                                                                                                                                                                                                                                          | Where it runs                                   | Result at `53729fe36c`                                                                                                                                                                                          |
| --- | -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C1  | Local CI gates all pass                            | `bash scripts/ci-local-gates.sh`; last line `GATES: ALL PASS`. The receipt it leaves is read by C2's command.                                                                                                                                                                                                                                                                                               | The Mac (the gates machine)                     | Not run in this packet's session. `convergence_decision.py` reports "ci-local-gates receipt is not CURRENT for HEAD 53729fe36c58".                                                                              |
| C2  | No open High or Critical finding; fixes retested   | `python3 scripts/masterpiece/convergence_decision.py --state scripts/masterpiece/state.json`; PASS is `"decision": "COMPLETE"`. For the release artifact also `node scripts/evaluate-release-security.mjs --register docs/security/threat-exception-register.json --artifact-digest <sha256:...> --profile FIRST_SCHOOL_PORTAL_V1`; PASS is exit 0 (ELIGIBLE).                                              | Any checkout; backend receipt from the Mac      | `NOT_COMPLETE`: open binding medium finding `students-F2`, and the canonical backend and gates receipts are not current for this HEAD. The security verdict needs an artifact digest, which does not exist yet. |
| C3  | Two consecutive clean attack rounds                | **OPEN.** No command in the repository counts attack rounds; searched `docs/`, `scripts/` and `.claude/` for "attack round". The nearest repository measure is `python3 scripts/masterpiece/loop.py status` (coverage and ledger integrity), which is a different loop. Under INV-VERIFY-053 a zero-finding sweep is a learning checkpoint, not a countable repeat, so a round count alone cannot prove C3. | To be defined                                   | `loop.py status`: `coverage: 0.00% (0/12576 reachable files audited)`, `coverage_provenance: PREBOOTSTRAP_NO_EVIDENCE`, `ledger_integrity: PASS (0 reasons)`. Attack rounds: no repository record.              |
| C4  | Every first-school journey recorded                | `E2E_LIST_A_JOURNEYS=true pnpm --filter @brightpath/portal exec playwright test e2e/list-a-` against the loopback staging stack, with the seeded accounts and fixtures that `apps/portal/e2e/list-a-gate.ts` requires. PASS: every list A row in [V1_LIST_A_INVENTORY.md](../release/V1_LIST_A_INVENTORY.md) is PROVEN.                                                                                     | The Mac (staging stack)                         | Not run here. The inventory's summary counts 10 NOT_PROVEN rows (for example rows 44 and 45 after the 2026-12-06 correction).                                                                                   |
| C5  | Hosted runbook rehearsed to a working first school | Every row of [HOSTED_RUNBOOK.md step 14](../deployment/HOSTED_RUNBOOK.md#14-acceptance-smoke-prove-a-working-first-school-not-merely-health) observed. **OPEN:** the runbook states that no authenticated empty-school smoke runner exists, so no single command proves this yet.                                                                                                                           | Practice stack on the Mac, then the real target | First school NOT REACHED. Steps 11 to 14 cannot finish (product gaps P1, P2, P3; section 5).                                                                                                                    |
| C6  | Everything else closed or listed with an owner     | Section 7 of this packet: every open item has an owner. **OPEN:** no command checks that the list is complete; only `loop.py status` checks the finding ledger (`ledger_integrity: PASS`).                                                                                                                                                                                                                  | By review                                       | Section 7 lists the open items known on 2026-12-11.                                                                                                                                                             |

Criteria met at `53729fe36c`: **0 of 6**.

## 3. Accounts, plans and signatures on the unpaid path, in order

Order: decisions first, then slow outside processes, then quick self-serve
steps. Free-plan limits were re-read on 2026-12-11 from the provider pages named
in each row.

| #   | Item                                          | Unpaid path                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Marker                                                   | Who                                               |
| --- | --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- | ------------------------------------------------- |
| 1   | Sign the two November destination records     | `OWNER_DECISIONS_2026-11-19.md` is "DRAFT — NOT SIGNED".                                                                                                                                                                                                                                                                                                                                                                                                                         | **[MILTON SIGNS]**                                       | Milton                                            |
| 2   | First school's country                        | Not recorded. Sets the law, the database region and any registration (LAUNCH_PACKET row 2).                                                                                                                                                                                                                                                                                                                                                                                      | Decision                                                 | Milton                                            |
| 3   | Legal company, counsel, school agreement, DPA | Unchanged from LAUNCH_PACKET rows 3, 4, 28 to 30. No real school data before counsel signs off (`LB-08-LEGAL-PRIVACY.md`).                                                                                                                                                                                                                                                                                                                                                       | **[MILTON SIGNS]** agreements                            | Milton                                            |
| 4   | Vercel account for portal, marketing, backend | Hobby, $0. Cron on Hobby: "Once per day", and "Cron expressions that would run more frequently will fail during deployment" (vercel.com/docs/cron-jobs/usage-and-pricing, read 2026-12-11). `backend/vercel.json` declares 10 crons, all more often than daily, so a Hobby deploy of the backend as committed fails (section 7, item E6). Hobby is for "personal or non-commercial use" per Vercel Terms §4 as quoted in LAUNCH_PACKET §3.1 (read 2026-11-27; not re-read here). | **[PAID PLAN?]** Pro is $20/month (LAUNCH_PACKET row 14) | Milton decides; engineering fixes E6 either way   |
| 5   | Hosted Supabase (database, sign-in, storage)  | Free, $0: "Limit of 2 active projects"; "Free projects are paused after 1 week of inactivity"; "Automatic backups" not included (supabase.com/pricing, read 2026-12-11). A school idle over a holiday week would find its project paused.                                                                                                                                                                                                                                        | **[PAID PLAN?]** Pro "From $25 / month"                  | Milton                                            |
| 6   | Machine that runs the host cron               | **OPEN.** The decision names a host cron but no host. It must be always on and reach the backend over HTTPS. GitHub Actions scheduled runs are not an option while hosted minutes are exhausted (`docs/ops/LOCAL_ACTIONS_RUNNER.md`). Candidates in the repository: the self-host VM of ADR-009, or a machine Milton owns.                                                                                                                                                       | Decision                                                 | Milton                                            |
| 7   | Domain                                        | About $10.46–11.17 a year (third-party listings, LAUNCH_PACKET row 6). Email sender authentication cannot be set on a `vercel.app` name (`LB-29-DOMAIN-DNS.md`). No free substitute is recorded.                                                                                                                                                                                                                                                                                 | **[PAID PLAN?]** small yearly cost                       | Milton                                            |
| 8   | Email sender (invitations, recovery)          | Resend Free caps at 100 emails a day; the 2026-10-07 record says no free tier for production (LAUNCH_PACKET row 27). Independently, invitation delivery is unconfigured in every release-restricted runtime (P3), so no provider choice sends an invitation today.                                                                                                                                                                                                               | **[PAID PLAN?]** Resend Pro $20/month                    | Milton; P3 is engineering                         |
| 9   | Uptime and phone alerts                       | The 2026-10-07 record chose Checkly plus Pushover and says a free tier is not used to watch a live school (LAUNCH_PACKET row 26). No unpaid alternative is recorded.                                                                                                                                                                                                                                                                                                             | **[PAID PLAN?]**                                         | Milton                                            |
| 10  | Off-site backup and its key                   | Supabase Free has no automatic backups (row 5). The nightly backup has failed since 2026-09-12 (`OWNER-OPS-001.md`). `BP_BACKUP_KEY_FILE` is owner-generated and escrowed (HOSTED_RUNBOOK step 2).                                                                                                                                                                                                                                                                               | Owner custody                                            | Milton holds the key; engineering repairs the job |
| 11  | Release signing keys and the six owner acts   | O1 key custody, O2 boot receipt, O3 artifact, O4 Amendment 4, O5 baseline and profiles, O6 widen and re-enable receipts (section 4, steps 7 and 11). Hardware tokens or a key service: price not established (LAUNCH_PACKET row 32).                                                                                                                                                                                                                                             | **[MILTON SIGNS]**                                       | Milton                                            |
| 12  | Profile and decision receipts                 | PROFILE-R2 (`docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md`, "DRAFT — NOT SIGNED"); Amendment 3 accept or reject (`ADR-007-AMENDMENT-3-PRE-PRINCIPAL-CEREMONIES.draft.md`); the pre-principal amendment for rows 4, 6 and 11 (to be drafted, section 7 item E9); the pending-cells and profile-exclusions receipt drafts in the same folder.                                                                                                                        | **[MILTON SIGNS]**                                       | Milton                                            |

Signed already (for orientation, not counted as work left): PROFILE-R1,
TRUST-R1, TRUST-R2, TRUST-R3 and TRUST-R4 (each file's status line in
`docs/product/receipts/` and `docs/product/owner-decisions/`).

## 4. Hosted runbook steps 1 to 16, in order, with who does each

Source: [HOSTED_RUNBOOK.md](../deployment/HOSTED_RUNBOOK.md), the single ordered
procedure. Roles: **Milton** (owner; signs, holds keys, owns accounts);
**Deployer** (the person Milton delegates to run the deployment; may be Milton,
per
[HOSTED_BOOTSTRAP.md section 1](../deployment/HOSTED_BOOTSTRAP.md#1-first-platform-operator--owner-with-a-delegated-deployer));
**School admin** (the first school's administrator); **Script** (a repository
command). Agents never run a `SIGN` command, apply a hosted migration or read a
secret.

| Step | What                                                  | Who                                                                                                                            | Status at `53729fe36c` (per the [2026-12-09 rehearsal](../evidence/hosted-runbook-rehearsal-20261209.md) unless noted) |
| ---- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| 1    | Prerequisites, accounts, immutable starting commit    | Script checks the workstation; Milton records the account-settings receipt (signup, anonymous sign-in, Data API, Realtime OFF) | Practice ran. Hosted accounts: none (section 3).                                                                       |
| 2    | Allocate isolation, generate secrets by name          | Script for practice; Milton for the bootstrap secret, mail credential, backup key and release keys                             | Practice ran.                                                                                                          |
| 3    | Build the backend image; build the portal             | Script (`docker build`, `pnpm --filter @brightpath/portal build`), run by the Deployer                                         | Practice build ran.                                                                                                    |
| 4    | Start the provider core                               | Script (practice); Milton creates the hosted project                                                                           | Practice ran.                                                                                                          |
| 5    | Apply application migrations                          | A migration operator Milton names, with `deploy/selfhost/migrate.sh` (Compose only)                                            | Not run (worker scope). **OPEN:** no reviewed migration procedure for a managed database (step 5 text).                |
| 6    | Private storage buckets                               | Script `scripts/bootstrap-file-buckets.mjs`, run by the Deployer with credentials injected by name                             | Practice ran.                                                                                                          |
| 7    | Boot policy, release root, owner signatures           | Script `backend/scripts/hosted-release-root.mjs prepare`/`show`/`envelope`/`verify`; **[MILTON SIGNS]** O1, O2, O3             | Practice root failed on P6 (open PR #875 addresses it, not merged).                                                    |
| 8    | Start backend; check proxy and public boundary        | Deployer; script `probe`                                                                                                       | Practice backend start recorded; health with a signed boot not reached.                                                |
| 9    | Scheduler credential and schedule                     | Deployer installs the host cron; `CRON_SECRET` from step 2                                                                     | Not run. P4: scheduled routes unmapped in the typed catalogue (open PR #874 covers the example half). See item E5.     |
| 10   | Bootstrap the one platform operator and release owner | Deployer runs `backend/scripts/bootstrap-hosted-operator.mjs` for Milton's confirmed provider subject                          | Not run (needs step 5).                                                                                                |
| 11   | Owner acceptance, signed profiles, step-up            | **[MILTON SIGNS]** O4 (`python3 scripts/sign-adr007-amendment-4.py SIGN ...`), O5, O6                                          | Blocked: P1 (no v2 boot path, no profile payload producer), P2, P5.                                                    |
| 12   | Provision the first tenant and school                 | Milton as platform operator, through the portal                                                                                | Blocked by P1, P2.                                                                                                     |
| 13   | Administrator invitation, setup, acceptance, sign-in  | School admin                                                                                                                   | Blocked by P3 (invitation delivery unconfigured) and profile admission.                                                |
| 14   | Acceptance smoke: a working first school              | School admin and Deployer                                                                                                      | No runner exists. First school NOT REACHED.                                                                            |
| 15   | Backup, restore drill, rollback rehearsal             | Deployer runs `pg-dump-hourly.sh` and `restore-drill.sh`; Milton holds the backup key                                          | Not run.                                                                                                               |
| 16   | Stop and delete the throwaway project                 | Script (`rehearsal.mjs down`), practice only                                                                                   | Practice ran.                                                                                                          |

## 5. Product gaps that block steps 11 to 14

From the
[2026-12-09 rehearsal record, section (b)](../evidence/hosted-runbook-rehearsal-20261209.md#b-product-defects--missing-capabilities--6-grouped-gaps-not-fixed-here).
No signature closes any of them.

| Gap | In one line                                                                                           | Blocks       | Owner       |
| --- | ----------------------------------------------------------------------------------------------------- | ------------ | ----------- |
| P1  | v2 boot verification not wired; no signed baseline or profile payload producer for O5 and O6          | Steps 11–14  | Engineering |
| P2  | Control and provisioning routes lack their runtime bindings; provisioning lacks its lifecycle step-up | Steps 11, 12 | Engineering |
| P3  | Invitation delivery is unconfigured in every release-restricted runtime                               | Step 13      | Engineering |
| P4  | Scheduled routes unmapped in the typed catalogue (example half addressed by open PR #874)             | Step 9       | Engineering |
| P5  | Local provider signs with a shared secret; production accepts only asymmetric JWKS                    | Steps 11–13  | Engineering |
| P6  | Response-proof output not pure JSON (open PR #875)                                                    | Step 7       | Engineering |

## 6. Day 0 to day 7 for the first school

Precondition: step 14 has passed on the real target and items 1 to 12 of section
3 are settled. **The repository prescribes no day-by-day plan**; this schedule
is assembled from the release profile's list A
([FIRST_SCHOOL_PORTAL_V1.md](../product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md),
section 3A, row numbers below) and the recorded on-call option
(`OWNER-OPS-001.md` Option A: solo on-call in school hours, with the school
keeping paper registers in parallel). It assumes the school's written policies
were collected at onboarding (`LB-07-SCHOOL-POLICY.md`).

Every day, the operator (Milton) checks: `GET /api/v1/health/detailed` shows
every check up; the host cron logs show each ON job ran (drain, comm outbox,
audit seal); last night's backup archive exists with its `.sha256` sidecar.

| Day | School admin and staff                                                                                                                                                                                             | Operator (Milton)                                                                                         | Rows                  |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------- | --------------------- |
| 0   | Admin accepts the invitation, sets a password, enrols TOTP MFA, signs in                                                                                                                                           | Provisions the tenant and school; activates the agreed entitlement; confirms the invitation was delivered | 1, 3, 5–7, 10, 11, 52 |
| 1   | Admin sets the academic year and terms, levels, subjects, classes; publishes the attendance policy and the academic-publication policy (the first-school assessment policy, per the 2026-12-11 delegated decision) | Watches health and the audit seal job                                                                     | 15–18, 20, 23         |
| 2   | Admin invites staff; staff accept; admin issues grants and assigns staff to subjects and classes                                                                                                                   | Confirms each invitation arrived; on a wrong invitation, admin revokes it                                 | 10–14, 19, 53         |
| 3   | Admin onboards learners (single or batch of at most 1,500), then enrols them into a period and class                                                                                                               | Watches the job drain for the batch                                                                       | 21, 50, 51, 55        |
| 4   | Teachers open a session, mark each learner, commit; correct with a reason where needed; admin reads attendance views                                                                                               | Compares one committed register with the school's paper register                                          | 24–28                 |
| 5   | Finance preparer drafts the fee policy; a different approver publishes it; fee items, invoices, manual payments, allocations                                                                                       | Watches the comm outbox if notices are sent                                                               | 36–40, 47–49          |
| 6   | Teachers define an assessment, save and submit grades; an approver (not the submitter) approves; admin publishes to staff                                                                                          | None beyond the daily checks                                                                              | 29–35                 |
| 7   | Review: admin reads statements and finance views; practises a staff exit (grant revoke plus session revoke) on a test account                                                                                      | Runs a restore drill on a scratch target and records RPO and RTO; reads audit search for the week         | 9, 14, 41, 42, 45     |

Rows out of the first release on 2026-12-11 (delegated decision, section B): row
43 report view (until the read carries a school predicate); row 45 school audit
search (after the operator lane is split, follows PR #871); row 41 tenant-wide
statement read. Scheduled staff exits are OFF, so staff exit is the day 7 manual
drill.

## 7. Rollback

From HOSTED_RUNBOOK step 15 and
[SELFHOST_RUNBOOK.md section 6](SELFHOST_RUNBOOK.md#6-rollback-and-recovery):

1. Stop new ingress and scheduled work first. On the host cron path, comment out
   the crontab lines before anything else: a Vercel alias rollback does not
   touch a host cron, and on a function target it does not restore cron
   configuration either.
2. Identify the exact prior compatible artifact, its public release root and its
   schedule.
3. Promote it through the host's governed path under Milton's authorization.
4. Re-verify identity, boot pins, monotonic receipt state, health and the whole
   step 14 smoke.
5. Never down-migrate, delete audit history, rebootstrap, replay an old baseline
   as ENABLED, or replace an owner receipt with practice material. A database
   newer than the code needs owner-reviewed forward recovery or a separately
   restored target.
6. Data: restore into a scratch target first; Milton decides how to reconcile
   (SELFHOST_RUNBOOK section 6).
7. School side: the school keeps paper registers during the observation window
   (OWNER-OPS-001 Option A), so a rollback loses no attendance. For a single
   school, containment is tenant restrict (row 2, operator only), which keeps
   all records.

## 8. Open items and owners

| ID  | Item                                                                                                                                                                                                                                                                                                                                                                   | Owner                             |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| M1  | Sign the November destination records; decide the country; legal company, counsel, school agreement and DPA (section 3 items 1–3)                                                                                                                                                                                                                                      | Milton                            |
| M2  | Decide each **[PAID PLAN?]** row: Vercel, Supabase, domain, email, monitoring (section 3 items 4, 5, 7–9)                                                                                                                                                                                                                                                              | Milton                            |
| M3  | Name the machine that runs the host cron (section 3 item 6)                                                                                                                                                                                                                                                                                                            | Milton                            |
| M4  | Signatures O1–O6, PROFILE-R2, Amendment 3 accept or reject, the pre-principal amendment, the remaining receipt drafts (section 3 items 11–12)                                                                                                                                                                                                                          | Milton                            |
| E1  | Product gaps P1, P2, P3, P5 (section 5)                                                                                                                                                                                                                                                                                                                                | Engineering (orchestrator)        |
| E2  | P4 and P6: review and merge open PRs #874 and #875                                                                                                                                                                                                                                                                                                                     | Orchestrator                      |
| E3  | An authenticated empty-school smoke driver for step 14, so C5 is one command                                                                                                                                                                                                                                                                                           | Engineering                       |
| E4  | A reviewed migration procedure for a managed database (step 5)                                                                                                                                                                                                                                                                                                         | Engineering                       |
| E5  | **Contradiction to settle:** the delegated decision says the host cron calls the scheduled routes over HTTP with the cron secret, but `deploy/selfhost/crontab.example:30` (and every job line after it) runs the CLI in process (`node dist/cli/run-cron.js`), and HOSTED_RUNBOOK step 9 says CLI transport refuses a restricted runtime. One of the two must change. | Orchestrator                      |
| E6  | `backend/vercel.json` declares 10 sub-daily crons; on Vercel Hobby those fail the deployment. If the backend runs on Hobby, the `crons` block must not ship (the host cron replaces it).                                                                                                                                                                               | Engineering, after M2             |
| E7  | Repair the nightly backup and its target (`OWNER-OPS-001.md`), and define the step 15 smoke against restored data (SELFHOST_RUNBOOK section 3.3 item 4)                                                                                                                                                                                                                | Engineering; Milton holds the key |
| E8  | Define a command for C3 (attack rounds) and a completeness check for C6                                                                                                                                                                                                                                                                                                | Orchestrator                      |
| E9  | Draft the ADR-007 amendment that opens the pre-principal class to rows 4, 6 and 11 (delegated decision, section B)                                                                                                                                                                                                                                                     | Orchestrator drafts; Milton signs |
| E10 | Rows 41, 43 and 45 work named in section 6                                                                                                                                                                                                                                                                                                                             | Engineering                       |
| E11 | Record the 2026-12-11 delegated decisions in the repository, marked delegated and not owner-signed                                                                                                                                                                                                                                                                     | Orchestrator                      |

## 9. How this packet was checked

Run on `53729fe36c` in a clean checkout, 2026-12-11:

```sh
python3 scripts/masterpiece/convergence_decision.py --state scripts/masterpiece/state.json
# {"decision": "NOT_COMPLETE", "head": "53729fe36c...", "reasons": [ ... ]}
python3 scripts/masterpiece/loop.py status
# ... ledger_integrity: PASS (0 reasons)
python3 -c 'import json;print(len(json.load(open("backend/vercel.json"))["crons"]))'
# 10
```

Every repository path cited in this packet exists at that commit (checked with a
path listing, not a link checker). Nothing here was run against a hosted
account.
