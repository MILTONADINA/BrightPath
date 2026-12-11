# CTO delegated decisions: scheduler (2026-12-11)

**Status: delegated decisions, recorded by the CTO agent. This is not an owner
review, not an owner signature and not an owner approval.** The owner did not
review this text and may reverse any ruling. Nothing here signs, approves or
marks any receipt, release profile, manifest or ADR as signed, and nothing here
admits or runs an operation.

## Delegation

The questions were the six open scheduler questions in the body of draft PR #874
(runbook step 9, product gap P4). The owner answered them in the project's main
chat, in these words:

> "Make those decisions, that's rhe whole point of having you" (2026-12-11
> 06:40:22 UTC, 12:40 AM Central)

> "For signatures tell it to give the link to run so that I sign" (2026-12-11
> 06:41:23 UTC, 12:41 AM Central)

The delegation covers those six questions and nothing else. The rule behind
every ruling: the smallest thing that gives one first school a working release;
the safer option where two would work; no paid hosting plan; no new database
column or hosted migration where an existing field will do. Where the code does
not fit a ruling, the ruling is not forced; the mismatch is listed under "Where
the code does not fit yet".

## Rulings

1. **Host cron calling the scheduled routes over HTTP with the cron secret is
   the scheduler.** No paid Vercel plan is assumed and nothing depends on Vercel
   cron. If the backend ever runs on Vercel, the same calls come from outside
   it.
   - Why not the alternatives: Vercel cron at these frequencies needs a paid
     plan (ADR-009 lines 38-39); the in-process CLI is refused in every
     release-restricted runtime (below).
2. **Job drain is one catalogue operation for the whole queue drain.** A job
   stays refused at run time unless the operation that enqueued it is enabled in
   the manifest.
3. **The scheduler is one distinct system caller,** named after the repo's
   existing caller-label pattern, authenticated only by the cron secret, with no
   tenant powers beyond each job's own operation.
4. **Intent and effect ids for a job are the job row plus its existing
   `effect_id`.** No new column.
5. **Operation ids for scheduled jobs are proposed in the catalogue's existing
   naming pattern, confirmed by the orchestrator at merge and frozen at merge.**
   Proposed: `job.queue.drain`, `communication.outbox.drain`,
   `audit.integrity.run_pass`.
6. **At launch:** the audit seal pass is on; job drain and the communication
   outbox drain are on; scheduled staff exits are off (a first school ends
   access by hand with grant revoke and session revoke); every other scheduled
   job is off unless a first-school row needs it.

## What was done under these rulings

The three on-at-launch routes are entries in the release operation catalogue
(`backend/src/release-catalogue/release-catalogue.entries.ts`), as
`SCHEDULED_JOB`, authentication class `MACHINE`, scope `PUBLICATION`. Listing is
not enabling: a restricted runtime still refuses each of them until a signed
manifest names it and an execution definition for the scheduler caller exists.
The seven other scheduled routes stay unmapped.
`backend/src/release-catalogue/release-catalogue-scheduled-triggers.spec.ts`
holds these facts.

A later delegated decision, relayed by the coordinator at 2026-12-11T07:11Z and
likewise not owner-signed, placed the host cron on the same host that runs the
backend, calling the routes over HTTP with the cron secret. Under it,
`deploy/selfhost/crontab.example` now runs `node dist/cli/call-cron.js <job>`
inside the backend service (`backend/src/cli/call-cron.ts`): one loopback GET
per job with the service's own `CRON_SECRET` as the Bearer header, exit 1 on a
missing secret, a transport error or any status outside 2xx, and no secret on
any crontab line. `backend/src/cli/call-cron.spec.ts`,
`deploy/selfhost/tests/crontab-example.test.mjs` and clause INV-VERIFY-159 hold
this.

At 2026-12-11T07:34Z the owner wrote, in reply to the question whether to remove
the Vercel crons: "You make all decisions, even on the vercel crons". The
delegate decided to remove them. `backend/vercel.json` now declares no crons,
because the free Vercel plan refuses any that run more than once a day and the
host cron already calls every scheduled route. The ten schedules are unchanged
and now live in `backend/cron-schedule.json`, which the registry, the crontab
example, the operation catalogue generator and the hosted release build read
instead. `backend/src/common/deployment-cron-routes.spec.ts` fails if
`backend/vercel.json` declares `crons` again. Like the rulings above, this is a
delegated decision, not an owner signature.

## Where the code does not fit yet

- Rulings 2 and 4: `job_queue` has no field naming the operation that enqueued a
  job (`backend/prisma/schema.prisma` line 8934), and the job kinds do not
  identify one operation. The only carrier is the payload's `_authority`
  envelope, which holds a principal, a scope and a generation stamp, not an
  operation. Every leased job is refused today at
  `backend/src/queues/job-drain-run.helper.ts` line 68, and one refusal rejects
  the whole leased batch. Ruling 2 cannot be met without a new field or a
  derivation rule, which ruling 4 forbids adding; this needs an owner or
  orchestrator call.
- Ruling 3: the execution registry installs one caller label only, portal web
  (`backend/src/release-authority/release-authority-execution-registry.helper.ts`
  line 64), and the manifest's surface vocabulary is closed to PORTAL, PWA,
  NATIVE, API and MARKETING
  (`backend/src/release-authority/profile-evidence-admission.helper.ts` lines
  68-70). A scheduler label such as surface API, channel cron would fit the
  vocabulary, but installing it is a release-authority change that was not made
  here.
- Ruling 6's reason for the outbox ("invitations depend on them"): the
  invitation email is sent in the request through the email effect boundary
  (`backend/src/identity/invitation-setup-link-delivery.adapter.ts` line 99),
  not through the outbox or the job queue, and the outbox drain claims nothing
  while no SMS provider is configured
  (`backend/src/communication/outbox/comm-outbox-worker.service.ts` line 68).
  Listing the outbox drain is still harmless.
- Effect bound: with no `job_schedule_policies` row and no `JOB_DRAIN_MAX_WORK`,
  the job drain is bounded by time only
  (`backend/src/queues/job-drain.service.ts` lines 66-69). The catalogue entry
  declares the policy table's upper limit, 10000; a deployment that admits the
  drain must set a policy row or the variable.

## Still needs the owner

A signed manifest that names these operations, with matching scope, caller label
and stream bounds, is the owner's to sign. Per the owner's words above, the
orchestrator gives the owner the exact command or link to run, what it signs in
one line, and its digest; the owner runs it.
