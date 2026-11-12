# Runbook: communication outbox, indeterminate operations and provider status

Owner: the on-call role named by OWNER-OPS-001 (or its successor).
Source: `features/feature-09-communication-moderation.md` FR-013, FR-023, FR-026
(AC-011), Observability & Operations, Failure Modes & Recovery.
Signal catalogue: `backend/src/communication/cross-cutting/comm-signal-catalogue.ts`.

All thresholds below are **provisional** (OPS-ALERTING-THRESHOLDS). They are
confirmed per communication profile; until then they are not an agreed SLO.

Support and on-call see operation ids, states, reasons and ages only. Never read,
copy or paste message bodies, phone numbers, email addresses, provider payloads or
evidence into tickets, chat or logs.

## Signals

| Signal id | Metric | Threshold | Severity | Section |
|---|---|---|---|---|
| `COMM-SIG-INDETERMINATE-PAID` | `comm_indeterminate_age_seconds{channel_class="paid"}` | > 1 hour | page | [Indeterminate operations](#indeterminate-operations) |
| `COMM-SIG-INDETERMINATE-UNPAID` | `comm_indeterminate_age_seconds{channel_class="unpaid"}` | > 24 hours | page | [Indeterminate operations](#indeterminate-operations) |
| `COMM-SIG-OUTBOX-AGE` | `comm_outbox_oldest_age_seconds` | > 10 minutes | ticket | [Outbox backlog](#outbox-backlog) |
| `COMM-SIG-UNTRIAGED-REPORTS` | `moderation_open_age_seconds{state="untriaged"}` | > 2 school days | ticket | [Untriaged reports](#untriaged-reports) |

Read current values from the internal signal route
`GET /internal/cron/comm-signals` (CronSecretGuard). It returns aggregate ages with
owner, threshold and runbook; a signal that cannot be measured reads `unknown`,
which is never treated as healthy.

## Invariants you must not break while recovering

1. **Never resend an indeterminate operation.** A lost response, a malformed
   response, a connection drop or a worker death after the effect marker may have
   produced a provider effect. The row stays `indeterminate` with its reservation
   held. Only an authenticated provider status (signature plus account provenance,
   through `POST /internal/communication/provider-callback/{provider}`) may resolve
   it. Do not requeue, copy or re-enqueue it, and do not edit its state in SQL.
2. **Provider acceptance is not delivery and never a read.** `accepted` means the
   provider took the message. `delivered` is set only from an authenticated delivery
   report of a provider that supports them. No provider or push state sets a read.
3. **Every retry rechecks every gate.** A requeued lease and a quiet-hours deferral
   reach the provider only through the full recheck (relationship, learner scope,
   opt-in, opt-out, preference, block, quiet hours, budget, entitlement).
4. **Costs are exact minor units with a currency** and are never summed across
   currencies. An unverified cost is reported as unverified, not as zero.

## Indeterminate operations

Trigger: `COMM-SIG-INDETERMINATE-PAID` (SMS older than 1 hour) or
`COMM-SIG-INDETERMINATE-UNPAID` (email/in-app older than 24 hours).

Reasons you may see on the row (`suppression_reason`):

- `PROVIDER_OUTCOME_UNKNOWN`: the provider call threw or returned a malformed
  response.
- `ACCEPTANCE_NOT_RECORDED`: the provider accepted but the acceptance evidence did
  not commit.
- `LEASE_EXPIRED_AFTER_EFFECT_MARKER`: the worker died after marking the effect.

Steps:

1. Count indeterminate rows by channel and age (ids only). Check whether the
   provider is reachable and whether its status callbacks are arriving
   (`comm_provider_callback_rejected_total` and the service log line
   `comm_provider_callback_rejected provider=<key> reason=<category>`).
2. If callbacks are being rejected with `no_verifier`: no verifier is configured for
   that provider. This is the default (OWNER-PROVIDER-001 enables none). Rows cannot
   be resolved automatically; escalate to the owner. Do not add a verifier without an
   approved provider profile.
3. If rejected with `signature_or_account`: suspect a rotated signing secret, a wrong
   account, or spoofing. Do not disable verification. Escalate to security.
4. If rejected with `no_raw_body`: the application was started without raw body
   capture; the signature cannot be checked. Fix the deployment configuration.
5. If callbacks arrive but rows stay indeterminate with event reason
   `NO_PROVIDER_REFERENCE` or `OPERATION_NOT_MATCHED`: the provider did not echo the
   reference for an operation whose call threw. Ask the provider, through its
   authenticated status interface, for the status of that account and effect id.
   Record the provider's answer as an authenticated status event; never resolve by
   resending.
6. Recipients who need the content in the meantime are served by authorized in-app
   catch-up, which does not depend on the provider outcome.

## Outbox backlog

Trigger: `COMM-SIG-OUTBOX-AGE` (oldest dispatchable queued row older than 10
minutes; quiet-hours deferrals waiting for `not_before` are excluded).

1. Check the drain cron (`GET /internal/cron/comm-outbox`) is running and that
   `providerConfigured` is true. With no provider configured the worker claims
   nothing by design; rows wait.
2. Check for lease churn: many `lostLease` outcomes mean store errors before the
   effect marker; the rows are requeued and rechecked, never sent twice.
3. Check suppression reasons for a spike (budget, entitlement, quiet-hours policy
   not signed). `QUIET_HOURS_POLICY_NOT_SIGNED` means the school has not signed a
   quiet-hours policy for the channel; the school must sign one (LB-07). Do not
   insert a policy on the school's behalf.
4. Provider outage: leave rows queued. Do not switch to another channel; there is no
   silent fallback to a channel that is not admitted.

## Untriaged reports

Trigger: `COMM-SIG-UNTRIAGED-REPORTS` (an untriaged report older than 2 school
days). Counting school days needs the school calendar (LB-07); until a calendar
source is admitted this signal reads `unknown`. Triage through the moderation
queue with the `communication.moderation.triage` capability; on-call never reads
report content.

## Provider callback replay or spoofing

Every verified event is stored once per `(provider, provider_account_ref,
event_ref)`; a duplicate reads `replayed` and changes nothing. A callback can never
move a queued, leased, dispatching, suppressed or failed row, and a later
`accepted` never overwrites a recorded delivery. A spike in rejections (more than 5
percent of callbacks or 20 in 15 minutes) pages: treat it as a possible spoofing
attempt and escalate to security.

## Cost overrun

Costs are reported per currency (`comm_cost_minor_total{currency,channel}`). Never
add amounts across currencies. If the daily cost exceeds 150 percent of the
trailing 7-day median or the profile's daily budget, the budget gate stops further
reservations; confirm with the owner before raising any budget.
