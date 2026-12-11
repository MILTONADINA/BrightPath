# Feature 09 FR-022 and FR-024: why the rows stay NOT_PROVEN (2026-12-11)

Base: `dev` at `53729fe36`. Read-only sweep of `backend/src`; no behaviour was
changed for these two rows. Both need new capabilities or a changed authority
model (catalogue, OpenAPI and Dart contract changes), so neither is a small fix.
The earlier findings in `comm-fr022-024-20261130.md` still hold; this file adds
what the sweep found since.

## FR-022: channels are not independent capabilities

The row requires in-app, push, SMS, email, WhatsApp and voice to be separate
capabilities, each with its own provider, legal, privacy, accessibility, cost and
outcome semantics; an installed SDK or a named provider must not enable a channel.

| Finding | Where |
|---|---|
| The communication capability list has no channel capability for in-app, push, email or WhatsApp; voice has only `communication.voice.call` and `communication.voice.record`. | `backend/src/common/capabilities/communication.capabilities.ts` |
| The governed outbox and recipient operations admit only SMS (database CHECK), so SMS is the only channel with the outbox, lease and provider-admission path. | `comm_outbox_channel_check`, `comm_recipient_operations.channel` (migration `20261209100100_comm_dispatch_messages.sql`) |
| Notification delivery sends every channel the caller names: push goes straight to the push service, email and SMS jobs are enqueued by channel name. No channel capability and no per-channel provider admission is asked at enqueue. | `backend/src/notifications/notification-delivery.service.ts:130-136`; `backend/src/notifications/notification-delivery-outbox.helper.ts:82` (email), `:102` (SMS) |
| Per-channel provider admission exists, but only as an extra layer for messaging sends; it is not the channel capability the row requires. | `backend/src/communication/communication-provider-admission.service.ts:25-38` |

What would close it: one capability per channel in the catalogue (generated into
TypeScript and Dart), a grant-source decision (OWNER-GRANT-001 is still open, so
every grant is denied), and notification delivery asking the channel capability
and provider admission before any push, email or SMS effect. Owner: CTO decision
on the channel capability set, then a backend change.

## FR-024: some actions are not authorized by an explicit capability

The row requires every send, block, report, moderation step, preference change
and emergency action to be authorized by an explicit capability plus current
relationship, resource and purpose, never a role label, and the
`communication_role_permissions` matrix must not be the authority.

Already proven on `dev`: conversation send, block, report and preference
(`backend/src/communication/fr-024-capability-gate.spec.ts`), every legacy
`CommSendPermissionGuard` route with the matrix only narrowing
(`fr-024-legacy-guard-capability.spec.ts`), moderation triage, decision,
restriction, restoration and appeal outcome
(`moderation/comm-moderation-restrict-restore.spec.ts`,
`moderation/comm-moderation.spec.ts`), and emergency steps behind release
admission and capability (`emergency/comm-emergency.service.ts:171-191`).

| Finding | Where |
|---|---|
| Announcement publish, correct, withdraw and republish, and message edit and retract, are authorized by a grant table keyed by role labels. Every grant list is empty and the operations are disabled by release admission today, so nothing is granted, but the authority model is still a role label, not a capability plus relationship. | `backend/src/common/capabilities/durable-process-release-comms.capabilities.ts:40-74`; used at `communication/announcement-versions/announcement-versions.service.ts:159` and `messages/message-versions/message-versions.service.ts:47` |
| Send approval requests and their review are authorized only by route role lists; no communication capability is asked. | `backend/src/communication/communication-approvals.controller.ts:60` (`COMM_SENDER_ROLES`), `:73` (`COMM_ADMIN_ROLES`); `communication-approvals.service.ts:88`, `:111` |
| The send preview check is authorized only by the route role list. | `backend/src/communication/communication-preview-check.controller.ts:39` |
| Filing a moderation appeal and acknowledging an emergency carry no capability by design: the appeal is allowed only to the reported sender (`moderation/comm-moderation-step.helper.ts:172-176`), the acknowledgement only to a named recipient. Resolved later on 2026-12-11: the row now names these two relationship-only acts (delegated CTO decision), and removing either relationship check fails its existing test. | `backend/src/communication/moderation/comm-moderation.service.ts:96`; `backend/src/communication/emergency/comm-emergency.service.ts:137` |

What would close it: OWNER-GRANT-001 (a stored grant source, which needs a
migration), then moving the announcement, message-version, approval and preview paths onto
`requireCommCapability` with relationship, resource and purpose, with a whole-row
proof under the deny-all grant source.
