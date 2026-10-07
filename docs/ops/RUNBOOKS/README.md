# Runbooks for the controlled first-school release

One operator, one school, portal only. These five runbooks cover the failures
that stop the five critical journeys (`../OPERATIONAL_READINESS.md` section 2).
They replace, for this release, the generic documents in `docs/runbooks/`
(`auth-outage.md`, `deployment-rollback.md`, which describe a Supabase-direct
browser and a Render-era topology) and the thin `DATABASE_DOWN.md` that stood
here.

| Runbook | Use when | Alert rules |
| --- | --- | --- |
| [`LOGIN_OUTAGE.md`](LOGIN_OUTAGE.md) | Staff cannot sign in, or are signed out repeatedly | A05, A12, A13, A14 |
| [`BACKEND_5XX.md`](BACKEND_5XX.md) | The API answers 5xx or times out; a deployment went wrong; rollback | A01, A02, A06 to A08, A16 |
| [`DATABASE_DOWN.md`](DATABASE_DOWN.md) | `checks.database` is `down`, Prisma cannot connect, the Supabase project is paused | A03 |
| [`CRON_FAILURE.md`](CRON_FAILURE.md) | Jobs, emails or retention tasks stopped; cron history shows failures | A09, A10 |
| [`RELEASE_ENVELOPE_503.md`](RELEASE_ENVELOPE_503.md) | `503 RELEASE_AUTHORITY_UNAVAILABLE` | A03, A15 |

Backup, restore and recovery evidence: [`../BACKUP_AND_RESTORE.md`](../BACKUP_AND_RESTORE.md).
Release, cutover and rollback: [`../FIRST_SCHOOL_CUTOVER.md`](../FIRST_SCHOOL_CUTOVER.md).

## The first five minutes of any incident

1. **Write the time down** (UTC) and open an incident note. Everything after is
   a line in it. Request ids (`X-Request-Id`) beat prose.
2. **Classify.** SEV1 if the school cannot work or data may be exposed or lost;
   SEV2 if one journey or some users are affected; SEV3 otherwise.
3. **Tell the school** within 30 minutes of a confirmed SEV1: what is down, what
   staff do now (the paper fallback), when the next update comes.
4. **Look before touching.** `GET /api/v1/health` (is the function alive?) then
   `GET /api/v1/health/detailed` (which dependency?), both through the portal
   origin so the rewrite is exercised too:

   ```bash
   P=https://<portal origin>          # from the release receipt
   curl -sS -o /dev/null -w '%{http_code}\n' "$P/"
   curl -sS -i "$P/api/v1/health" | head -8
   curl -sS "$P/api/v1/health/detailed"
   ```

   `version` in the second answer is the backend's commit SHA; compare it with
   the release receipt. A 503 whose only failing check is `releaseAuthority` is
   the **contained** state, not a fault, until a profile has been activated.
5. **Stop exposure before diagnosing** when data may be wrong or leaking: suspend
   the profile (when the operator tooling exists) or roll back to a contained
   deployment, revoke sessions, then diagnose.

## Logs expire

Vercel Pro keeps runtime logs for **one day**. Within the first hour of an
incident copy the relevant request ids and share links into the incident note.
After a day the evidence is gone unless a drain was configured.

## Never

- Re-enable browser-persisted provider sessions to "get people in" (ADR-005
  rollback rule).
- Weaken the release guard, throttling or CSRF checks to clear an alert.
- Paste a secret, cookie, token, connection string or row into a chat, ticket or
  log. Use request ids and counts.
- Restore over a live database, or run a restore script against a hosted target
  you have not just created.
- Delete data to make an alarm stop.

## Template: incident note

```text
Incident:        <id>   Severity: <1|2|3>   Opened (UTC): <t>   Operator: <handle>
Journeys:        <J1..J5 affected>   School informed at (UTC): <t>
Detection:       <alert id / school report>   First request id: <id>
Timeline:        <t> <what was seen or done>
Cause:           <known | suspected | unknown>
Mitigation:      <rollback | suspend | restore | env fix | none>   Done at (UTC): <t>
Verification:    <canary green x3 | staff confirmation>
Data impact:     <none | describe, counts only>
Follow-ups:      <runbook change, gap id, owner packet>
```

## Proven status

A runbook is **proven** when a tabletop or a real incident has followed it and
the record says what it missed. None is proven yet; `../INCIDENT_TABLETOP.md`
runs the first four together. Each file ends with a "Last proven" line to update.
