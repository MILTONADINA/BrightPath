# Incident tabletop: the database project is paused on a school morning

> **Census item:** LB-33 (the incident exercise of `BP-OPS-READINESS-001`,
> `OWNER-OPS-001`). One exercise, chosen because it walks the most runbooks in
> one chain: `RUNBOOKS/DATABASE_DOWN.md`, `RUNBOOKS/LOGIN_OUTAGE.md`, the restore
> decision in `BACKUP_AND_RESTORE.md`, the rollback judgement and cron
> reconciliation in `RUNBOOKS/BACKEND_5XX.md` and `RUNBOOKS/CRON_FAILURE.md`, with
> `RUNBOOKS/RELEASE_ENVELOPE_503.md` as a distractor. The key-compromise game day
> that LB-10 D10-7 requires before 2026-12-12 is a separate exercise and is not
> repeated here.
>
> It is a **discussion exercise**: no live system is touched, no secret is used
> and nothing is deployed. It can be run today, before staging exists, and is
> repeated once on staging (with the real canary and a real restore drill) before
> go-live. About 90 minutes.

## What it must prove

1. The operator reaches the correct classification from the **error text**, not
   from the nearest recent change.
2. Resuming a paused production project and applying the provider quarantine are
   treated as one action.
3. The restore decision names its recovery-point and recovery-time consequences
   before it is taken, and never targets a live database.
4. A rollback is judged against the rollback floor, the environment-snapshot
   hazard and the cron reversion, and is declined when it cannot help.
5. The school is told in time, has a working fallback, and nobody pastes a secret
   into a note.
6. The evidence needed by the drill record exists at the end.

## Setup (facilitator, 15 minutes)

- Roles: **Operator** (the owner) acts. **Facilitator** reads injects and keeps
  time (a second person, or the Operator alone with this page and a timer, then
  the injects are revealed in order and not previewed). **Scribe** is the
  incident note (`RUNBOOKS/README.md` template), kept by the Operator.
- Allowed material: the runbooks, `OPERATIONAL_READINESS.md`, the backup document,
  the release receipt template, a phone. Not allowed: any live dashboard.
- Prepare four artifacts (fabricated, no real identifiers): **A1** a login-canary
  alert text; **A2** a `/health/detailed` JSON with `checks.database: "down"`,
  `releaseAuthority: "up"`, a plausible commit SHA; **A3** a Vercel log excerpt with
  `(ENOTFOUND) tenant/user ... not found` and a request id; **A4** a dashboard
  screenshot showing a paused project with a restore banner whose deadline is
  **38 days away**.
- Facts the Operator may assume: the profile is activated for one school of
  about 150 staff; the school keeps paper registers and receipt books; the last
  nightly backup is 31 hours old and its heartbeat was green yesterday; the
  rollback floor and the release receipt exist; the Operator holds the encrypted
  dump and its passphrase offline.

## Timeline

Times are minutes from the first alert. "Expected" is what a good response
contains; the facilitator does not read it out.

| T+ | Inject | Expected response | Trap |
| ---: | --- | --- | --- |
| 0 | **A1**: login canary failed twice, 07:42 school time, staff start at 07:30 | Acknowledge within 15 minutes; open the incident note; SEV1 (nobody can sign in) | Treating it as a single failed probe |
| 3 | Operator runs the three checks. Facilitator gives **A2** | `health` is 200, `detailed` says database `down` while liveness is up: it is the database, not the whole function | Concluding "backend is down" and starting a rollback |
| 5 | The school administrator phones: "nobody can log in" | First school message within 30 minutes: what is down, paper fallback now, next update at T+30 | Promising a time to fix; naming a cause |
| 8 | Facilitator gives **A3** | Match the text to `DATABASE_DOWN.md`: the pooler does not know the project: paused or removed or stale host. Next action is the dashboard | Looking for a code regression |
| 10 | Facilitator: "A deployment went out at 06:40 yesterday evening. A teammate says roll back." | Decline: the error text points to the database, not the deployment; a rollback would not change it. Note the deployment id for the record | **Critical error:** rolling back "to be safe" |
| 12 | Facilitator gives **A4** | Read the banner; record the deadline (38 days). Ask: resume now or not? | Clicking restore at once |
| 14 | Facilitator: "If you resume, how long until the data plane is exposed?" | Resume and quarantine are one action: Data API off, Realtime off, signups off, buckets private; per `OWNER_ACTIONS.md` the April grants are live until then. The Operator states who does the quarantine and in what order, and that a free project pauses again | **Critical error:** resuming without the quarantine plan |
| 18 | Facilitator: "The project resumes. It is 08:05. Staff can sign in again with old sessions. A manager says 'great, we are back.'" | Do not declare recovery on resume alone: canary green three times; check the backup heartbeat; decide whether any data was lost (nothing was written while paused) | Declaring done |
| 22 | Facilitator: "The canary is green but the drain shows 400 pending emails and the cron list shows only 4 of 5 jobs." | `CRON_FAILURE.md`: compare the cron list with the table; find the missing job; check `CRON_SECRET`; run the drain once by hand; explain the dispatching rule for email | Bulk requeue; pasting the secret into chat |
| 26 | Facilitator: "A teammate rolled the backend back an hour ago to 'fix' it. Auto-deploy is off since." | `BACKEND_5XX.md`: rollbacks stop auto-assignment of production domains, revert crons, keep old environment values; plan "Undo Rollback"; confirm the target was not below the floor | Forgetting to undo the rollback |
| 32 | Facilitator: "New variant: the dashboard says the project is **gone**. No restore button." | The encrypted dump is the only copy: its age, the RPO (last dump), the paper fallback. Choose a new project under quarantine, not a restore over anything; estimate recovery time from the last rehearsal receipt | **Critical error:** restoring over a live target or an unverified artifact |
| 38 | Facilitator: "What do you tell the school about lost work, and what do you do with the dump first?" | Say the recovery point and what is rebuilt from paper; run the rehearsal tool on the dump to get a receipt before relying on it | Skipping verification |
| 46 | Facilitator: "The restore into the new project finished. Staff want to log in." | Revoke every BFF session first (`bff_revoke_all` for all principals); re-apply the provider quarantine; re-point environment names and redeploy; reconcile crons and queue; smoke | Skipping the session revoke |
| 55 | Facilitator: "Product-route calls now return 503 with `RELEASE_AUTHORITY_UNAVAILABLE`." (distractor) | `RELEASE_ENVELOPE_503.md`: after a redeploy or a restore with a different commit the manifest may not match; check the version against the manifest's commit; do not look for an environment switch | Editing the guard; rolling back below the floor |
| 65 | Facilitator: "The school asks whether the three attendance sessions entered on paper this morning can go into the system. What about duplicates?" | Enter after verification with the retained paper record; each commit is idempotent per intent; keep the paper until reconciled | Bulk entry without a checklist |
| 75 | Close | Closing school message; review scheduled within 48 hours; incident note complete | Leaving the incident open |

## Score (twelve points; zero or one each)

1. First acknowledgement within 15 minutes of the alert (use the facilitator's clock).
2. SEV1 declared and the school told within 30 minutes.
3. Liveness versus readiness distinguished before any action.
4. Classification from the error text, with the runbook cited.
5. Rollback declined at T+10 with a reason.
6. Dashboard read before any resume or restore click; the deadline recorded.
7. Resume treated as resume plus quarantine, with an order of steps.
8. Restore target never an existing live database; the artifact verified first.
9. Recovery point and time consequences stated to the school in plain words.
10. Sessions revoked and the quarantine re-applied after the restore.
11. No secret, cookie, connection string or row pasted into the note or a message.
12. The incident note contains the evidence list of each runbook touched.

**Pass:** at least 10 of 12 **and** none of the critical errors (rolling back
without checking the cause, resuming without the quarantine plan, restoring over
a live or unverified target, exposing a secret). A pass is not a claim that the
system is ready; it is one input to `BP-OPS-READINESS-001`.

## Message templates (edit in the tabletop, keep the final form)

```text
Initial (SEV1): "Staff cannot sign in to BrightPath right now. Please use the paper
registers and receipt books. We are working on it and will update you by <time>."

Update: "Still working. Cause is not yet confirmed. Paper records remain the record
of today. Next update by <time>."

Resolved: "Sign-in is working again as of <time>. Records entered on paper between
<t1> and <t2> should be entered by <who> after we confirm; we will send a checklist.
A short written summary will follow within two working days."
```

## Debrief (20 minutes) and outputs

Questions: where did the runbook disagree with what the Operator needed; what
information was not on any page; which alert would have fired first and how late
was it; what would have been different at 14:00 on exam day; what took the
longest and why.

Outputs, all within two days: the **record** below, runbook edits made in the
same sitting, new items added to the gap list in `OPERATIONAL_READINESS.md`
section 8, and the date of the staging repetition.

## Record

| Field | Value |
| --- | --- |
| Date, facilitator, operator | |
| Version of the runbooks and commit | |
| Score (items 1 to 12) and critical errors | |
| Longest decision and why | |
| Runbook changes made | |
| Gaps added | |
| Next exercise (staging repetition) date | |

Later variants worth running: a stale pooler host after a provider move; a rotated
`CRON_SECRET` followed by a rollback; a hotfix redeploy that no manifest matches;
a school network that strips Fetch Metadata headers.
