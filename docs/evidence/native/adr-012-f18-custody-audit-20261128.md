# ADR-012 F18: custody audit trail (measurement and result)

Date: 2026-11-28. Branch: `feature/adr012-f18-custody-audit-20261128`, cut
from dev at `40d739f0a0`.

This record is local implementation evidence only. It does not accept custody,
does not change ADR-012 or its status, does not enable native sign-in and does
not carry the `INV-SEC-022` custody evidence marker.

## Requirement

ADR-012, CI-tier table, row F18
(`docs/architecture/ADR/ADR-012-NATIVE-SESSION-CUSTODY.md:533`):

> Backend jest: bind, native logout, capability revoke (accepted, rejected,
> replay), device-session revoke and server-observed provider rejection each
> write exactly one append-only audit row with actor class, session id,
> outcome and time. Fail on a missing row, or if any row or log line holds a
> token, a capability or its digest.

Threat T11 (`ADR-012-NATIVE-SESSION-CUSTODY.md:163`): "Insider:
provider-console, database or log access used to mint, read or revoke
sessions ... The custody audit trail is required (F18)."

Amendment A1 draft, "F18: custody audit trail"
(`ADR-012-AMENDMENT-A1-DRAFT.md:252-272`): "A rejected revoke must be recorded
without echoing the presented capability." and "`backend/src/auth/native-session.*`
writes no audit event, and the revocation table keeps state, not history."

So a row may hold neither the capability nor its digest: the ADR forbids both.

## Measurement (before any code change, dev tip `40d739f0a0`)

| Event | Route | Service | Audit row today | Table / columns | Append-only? |
| --- | --- | --- | --- | --- | --- |
| Bind | `POST auth/native/session/bind` (`native-session.controller.ts:64`) | `NativeSessionService.bind` (`native-session.service.ts:55`) | No | none. State only: `user_sessions` insert, `native_session_revocations` upsert of `capability_hash` | n/a |
| Native logout (cutoff set) | `POST auth/native/session/logout` (`native-session.controller.ts:91`) | `NativeSessionService.logout` (`native-session.service.ts:100`), cutoff at `:153-167` | No | none. State only: `user_sessions.is_active/ended_at`, `native_session_revocations.consumed_at` | n/a |
| Capability revoke (accepted, rejected, replay) | `POST auth/native/session/revoke` (`native-session.controller.ts:117`, `@Public`) | `NativeSessionService.revoke` (`native-session.service.ts:122`); rejection `:133`, replay `:135` | No | none | n/a |
| Device-session revoke | `POST auth/web-session/sessions/:ref/revoke` (`web-native-credentials.controller.ts:114`) | `WebNativeSessionService.revokeOne` (`web-native-credentials.helper.ts:394`) | Yes for the accepted case only (`:433`, written in the same transaction as the `user_sessions` update). Rejected (`:411`) and replay (`:417`) write nothing | `audit_logs`: `tenant_id, user_id, action='SESSION_REVOKED', resource_type='user_session', resource_id=NULL, changes={surface,current}, status='SUCCESS'`. No session id is recorded | Only after sealing. `audit_logs_append_only_guard()` (`supabase/migrations/20261110124408_78_security_audit_evidence.sql:112-138`) refuses UPDATE/DELETE only `IF OLD.sequence IS NOT NULL`; this writer uses `audit_logs.create`, which leaves `sequence` NULL, so the row stays updatable and deletable until the seal job chains it. TRUNCATE is refused (`20261127020000_gate73_history_no_truncate_guards.sql:347-350`) |
| Server-observed provider rejection | inside native logout | `NativeOnlineProviderRevoker.revoke` (`native-provider-revocation-helper.ts:58-59`) | No. A non-2xx answer, a timeout and a network error all become the same `503 INDETERMINATE`; nothing records which | none | n/a |

No native path logs: `native-*.ts` contains no `Logger` or `console` call.

### Existing audit sinks considered

- `audit_logs` (the tenant audit sink the auth module uses; `appendChainedAuditFact`
  in `backend/src/audit/audit-chain.helper.ts:152` is the chained writer, with no
  production caller today). `tenant_id` is NOT NULL, but a native session can
  carry no tenant: `native-session.controller.ts` passes `tenant_id ?? null`
  and the capability format admits `global` (`native-capability-helper.ts:11-13`).
  A rejected capability revoke has no verified tenant at all: the tenant in a
  refused capability is unauthenticated routing metadata
  (`native-capability-helper.ts:15`), and writing it into a tenant chain would
  let an anonymous caller append to any tenant's audit chain (and an unknown
  tenant uuid would fail the `tenants` foreign key, turning the typed 400
  into a 500).
- `platform_audit_log` (`20261117190000_platform_audit_log.sql`): CHECK
  `principal_type = 'PLATFORM_OPERATOR'`. A native user is not a platform
  operator; using it would mislabel the actor.
- `session_custody_audit_events` (`20261110124536_34_session_custody_audit_events.sql`):
  custody evidence receipts; `receipt_id` NOT NULL REFERENCES
  `custody_evidence_receipts`, and `event_type` is a closed list of four
  receipt kinds. It cannot hold a session event.
- `bff_session_events` (`20260906020000_durable_bff_sessions.sql:54-60`):
  foreign keys to `bff_session_principals` and `bff_sessions`, no outcome, no
  actor class, cascading delete.
- `auth_ceremony_events`: keyed by ceremony id.

None of them can hold the row F18 describes for every native event, so this
change adds one dedicated table (below). The device-session revoke keeps its
existing `audit_logs` row unchanged; the custody row is added beside it, in
the same transaction.

## Result

Pending; filled in by the result commit.
