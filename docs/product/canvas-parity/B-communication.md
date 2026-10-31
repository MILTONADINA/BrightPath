# Canvas to BrightPath parity study, domain B: communication, calendar and notifications

## Summary

BrightPath already has the core of this domain: a conversation inbox, announcements, calendar events, SMS and FCM push, a per-user channel preference table and a per-channel opt-in table. Offline-safe message send is also in place. The gaps are in what Canvas treats as product rules:

- Announcements cannot be scheduled. The create path forces publish-now, and there is no read state.
- There is no digest or frequency policy, and quiet hours are not enforced.
- There is no parent-teacher meeting booking.
- There are no per-guardian alert thresholds.
- There is no channel-bounce or suppression model.
- There is no account-wide notice.
- Recurring events store a pattern but have no expansion or per-occurrence edit rules.

Canvas SMS and bulk delivery sit behind a closed notification service, so there is little source to learn from. The P0/P1 items are announcement scheduling and read receipts, appointment booking, and channel health with digests.

I only read code. I wrote nothing, and I did not run Canvas code. All Canvas citations are relative to `ext/canvas-lms/` unless the path starts with `apps/`. Behaviour is paraphrased; only identifiers are named. Authorization and grants lessons are in `docs/product/LMS_LESSONS_CANVAS_BLACKBOARD_2026-10-09.md` and are not repeated here.

## Table

capability | BrightPath status | fit | priority | size
--- | --- | --- | --- | ---
1. Inbox, batch send, archive | partial | ADAPT | P1 | M
2. Announcements: schedule, targeting, read state | partial | ADAPT | P0 | M
3. Notification policies and digests | partial | ADAPT | P1 | M
4. Channel health: SMS, push, email, bounce | partial | ADAPT | P1 | M
5. Observer (guardian) alerts and thresholds | missing | ADAPT | P1 | M
6. Account-wide notices | missing | ADAPT | P2 | S
7. Calendar events and recurrence (timetable-like) | partial | ADAPT | P1 | M
8. Appointment groups (parent-teacher booking) | missing | ADOPT concept | P1 | L

## 1. Conversations, inbox and batch send

**Canvas behaviour**
- **Size cap:** a group conversation is capped at a configurable size, default 100 (`app/models/conversation.rb:160-166`). Over the cap, the create endpoint refuses unless the sender asks for individual bulk delivery (`app/controllers/conversations_controller.rb:441-454`).
- **Multiple recipients:** by default, one message to many recipients becomes one private thread per recipient. A group thread is opt-in.
- **Async batch:**
  - Sending can be async. The response is empty and the batch id comes back in a header (`conversations_controller.rb:457-493`).
  - Running batches are listable (`conversations_controller.rb:557-558`).
  - `ConversationBatch` has states created, sending, sent and error (`app/models/conversation_batch.rb:34,50,75,78`). It delivers in chunks of 25 (`conversation_batch.rb:42`) and clones the root message per recipient.
- **Participant state:**
  - Each participant has read, unread or archived (`app/models/conversation_participant.rb:36-38`) and an optional "starred" label (`:201`).
  - Unsubscribing flips the state and stops unread bumps (`:388-396`).
  - A new message revives an archived thread to read for the participant (`conversation.rb:528`).
  - Deletion is per participant (`conversation_participant.rb:355`).
- **Scopes:** the index API filters by unread, starred, archived and sent, plus context filters (`conversations_controller.rb:179-194`).

**BrightPath today: partial**
- **Tables:**
  - `conversations` has `is_archived` at conversation level, not per participant (`backend/prisma/schema.prisma:1459`).
  - `conversation_participants` has `last_read_at`, `is_muted` and `left_at` (`schema.prisma:1435`).
  - The legacy `messages`/`message_recipients` pair has per-recipient `read_at`, `archived_at` and `deleted_at` (`schema.prisma:3249`).
- **Offline send:** `conversation_messages.client_message_id` keeps at most one persisted row per client id; delivery guarantee unverified (`schema.prisma:1400`, `backend/src/messages/messages-send.service.ts:94`).
- **Endpoints:** create, send and read are in `backend/src/messages/conversations-crud.controller.ts:84,120,136`. Parent-teacher threads are in `backend/src/messages/conversations-parent-teacher.controller.ts:39-81`.
- **Broadcast:** broadcast targets are capped by `ArrayMaxSize(100)` (`backend/src/communication/comm-broadcast.dto.ts:46`, under `communication/dto/`).
- **Flutter:** screens exist in `apps/flutter/lib/features/messaging/screens/messages_screen.dart` and the neighbouring files.
- **Not found:** per-participant archive/star and a batch-status resource. I did not grep for the batch resource specifically.

**Fit: ADAPT.**
- Keep the one-private-thread-per-recipient default for class and bulk sends. That matches parents on shared phones, where a reply-all leak is the main risk.
- Skip user-facing stars and custom filters in the first term.
- Surfaces: Flutter owns parent and teacher messaging; the portal owns admin broadcast and desk use.

**Clean-room design**
- **Prisma:**
  - Add `state` (`unread|read|archived`), `starred` and `archived_at` to `conversation_participants`. Tenant and school scope already comes from the conversation. Add `school_id` per ADR-006 if the conversation lacks it.
  - Add `message_batches` with `tenant_id`, `school_id`, `created_by`, `state` (`created|sending|sent|partial|error`), `recipient_count`, `sent_count`, `idempotency_key` (unique per tenant and creator) and `root_message_id`.
- **Endpoints:**
  - `POST /messages/batches`: DTO with `recipient_user_ids ≤ 100` or an audience selector (class, grade), an `Idempotency-Key` header, and a fan-out cap per request. Larger audiences go through the existing broadcast path.
  - `GET /messages/batches?limit≤100&cursor`.
  - `PATCH /conversations/:id/participant` with `state` and `starred`.
- **Portal:** an MUI inbox with an "individual replies" toggle (the default) and a batch progress chip.
- **Flutter:** archive and unread gestures on the thread list.
- **Offline:** queue `send_message` (already keyed by `client_message_id`) and `set_thread_state` as allow-listed operations. Do not queue batch creation, because the server alone resolves audiences.
- **Tests:**
  - A 150-recipient request splits or rejects as designed.
  - Replaying the same idempotency key creates one batch.
  - A recipient from another tenant or school is rejected.
  - A new message revives an archived thread.
  - A chunk failure ends as `partial` with a retriable remainder.

**Priority and size:** P1, M.

**Closed-source dependency:** none. The Canvas inbox UI is a GraphQL React app under `ui/features/inbox`, which is open.

## 2. Announcements: scheduling, targeting and read state

**Canvas behaviour**
- **State:** an announcement is a discussion subclass. It can never be a draft (`app/models/announcement.rb:57-59`). A future post date holds it in a delayed state. Moving to active creates participants (`announcement.rb:217-225`).
- **Listing:** the API lists only active items whose post date has passed, unless the caller may see unpublished ones. It supports a latest-only mode, a lock/expiry filter (`announcement.rb:54`) and a date window (`app/controllers/announcements_api_controller.rb:95-137`).
- **Section targeting:** a section-specific announcement is filtered by visibility for users without manage rights (`announcements_api_controller.rb:125-136`). Participants resync when sections change (`announcement.rb:227-264`).
- **Observer alerts:** activation creates an alert for each observer whose student can see the announcement, but only if that observer set the per-student threshold (`announcement.rb:185-212`).

**BrightPath today: partial**
- **Table:** `announcements` has `publish_at`, `expires_at`, `is_published`, `channels`, and class, grade and department targets (`schema.prisma:571`). A materialized department audience exists in `announcement_department_recipients` (`schema.prisma:610`).
- **Gap 1:** the create helper hardcodes publish-now: `publish_at: new Date()` and `is_published: true` (`backend/src/communication/communication-announcement-input.helper.ts:22-23`). So scheduling and drafts cannot be created through the API.
- **Gap 2:** non-staff roles only see published items whose `publish_at` has passed (`backend/src/communication/announcement-visibility.ts:8-9`), so the read side already honours scheduling.
- **Gap 3 (read state):** `announcement-reads-model-count: 0` from my schema grep.
- **Endpoints:** `backend/src/communication/communication-announcements.controller.ts:51,72,95,115,134`.
- **Portal:** `apps/portal/src/pages/communication/AnnouncementsPage.tsx` and `ComposeAnnouncementDialog.tsx`.
- **No `school_id`:** `announcements` carries `organization_id`, not a school column.

**Fit: ADAPT.** Scheduling is essential for term-start notices. Take "latest only" and an expiry window. Skip Canvas's rich-media body and anything embedded.

**Clean-room design**
- **Prisma:**
  - Add a `status` enum (`draft|scheduled|published|expired`) next to `is_published`, with a backfill migration.
  - New table `announcement_receipts` (`tenant_id`, `school_id`, `announcement_id`, `user_id`, `read_at`, unique `(announcement_id, user_id)`, index `(tenant_id, user_id, read_at)`).
  - Reuse the `target_*` columns for classes, with an explicit `target_class_ids` join if multi-class is needed.
- **Endpoints:**
  - Extend the create/update DTOs with `publish_at` (ISO, ≥ now or null for draft) and `expires_at` (> `publish_at`), and remove the hardcoding.
  - `POST /announcements/:id/read` (idempotent by unique key).
  - `GET /announcements?status&cursor&limit≤100`.
  - `GET /announcements/:id/receipts` (staff only, paginated, counts plus a page of users).
- **Scheduler:** a job that flips scheduled to published at `publish_at`, materializes recipients and enqueues channel delivery. It is idempotent through a claim, in the style of `communication-broadcast-claim.helper.ts`.
- **Portal:** a schedule picker in the compose dialog, a status filter and a read-count column.
- **Flutter:** announcement list with unread badge.
- **Offline:** queue the `mark_announcement_read` operation. Leave composing online-only.
- **Tests:**
  - A scheduled item is invisible to parents before `publish_at` and visible after.
  - Marking read twice yields one receipt.
  - Cross-tenant and cross-school reads are denied.
  - The scheduler double-run sends once.
  - `expires_at ≤ publish_at` returns 400.

**Priority and size:** P0, M. Scheduling and read receipts are what a head teacher expects in week one.

**Closed-source dependency:** none.

## 3. Notification policies, frequency and digests

**Canvas behaviour**
- **Policy:** a policy is channel × notification type × frequency, with frequency one of immediately, daily, weekly or never (`app/models/notification_policy.rb:27-28`, `app/models/notification.rb:132-135`).
- **Defaults:** defaults come from the notification definition, and a user can disable all defaults (`notification.rb:320-363`).
- **Overrides:** per-user overrides per course or account scope exist (`app/models/notification_policy_override.rb:34-36`).
- **API:**
  - Preferences update per category or all at once (`app/controllers/notification_preferences_controller.rb:101,115`).
  - Policies are built when a channel becomes active (`app/models/communication_channel.rb:52,81`).
- **Digests:** a staged message gets a dispatch time offset by a frequency delay (`app/models/message.rb:125`). Summary-type items go to a dashboard path (`message.rb:959`).

**BrightPath today: partial**
- **Table:** `notification_preferences` has boolean channel switches (email, sms, push, whatsapp) and four category switches, unique per user (`schema.prisma:3339`). `message_opt_ins` is unique per tenant, user and channel (`schema.prisma:7894`).
- **Endpoints:** `backend/src/notifications/notification-preferences.controller.ts:38,49,66`.
- **Quiet hours:** not enforced. The code states there are no quiet-hour columns (`backend/src/notifications/notification-prefs.util.ts:49-51`). A timezone-aware helper exists but is unused (`notification-quiet-hours.helper.ts:1`).
- **Frequency/digest:** missing. `grep -niE 'digest' backend/prisma/schema.prisma` returns only `operation_digest` at line 6612, which is unrelated.
- **Scope:** no per-student or per-school override, for example a parent with children at two schools.

**Fit: ADAPT.** SMS costs money and daily digests save data, so frequency matters more here than in Canvas. Offer immediately, daily digest (default for non-urgent) and never, plus an "urgent always" class (fees overdue, closures, safeguarding) that bypasses digest and quiet hours. Skip weekly and per-course overrides in v1.

**Clean-room design**
- **Prisma:** `notification_category_policies` (`tenant_id`, `school_id` nullable, `user_id`, `category`, `channel`, `frequency`, unique `(tenant_id, user_id, school_id, category, channel)`). Add `quiet_start`, `quiet_end` and `timezone` (default to the school time zone) to preferences. Add `digest_queue` rows (`user_id`, `category`, `payload_ref`, `due_at`) with a claim column.
- **Catalogue:** the server owns the category catalogue and marks each category `urgent` or not. Clients cannot mark anything urgent.
- **Endpoints:** `GET /notifications/policies`; `PUT /notifications/policies` (bulk body ≤ 100 rows, `Idempotency-Key`); `PUT /notifications/quiet-hours`.
- **Portal:** an MUI settings grid of category × channel with a frequency select.
- **Flutter:** the same grid as a Material 3 list.
- **Offline:** policy edits can queue as an allow-listed `set_notification_policy` operation (last write wins, server timestamps). Digest delivery is server-only.
- **Tests:**
  - A digest groups N items into one send at `due_at`.
  - An urgent category bypasses quiet hours and digest.
  - A "never" channel sends nothing.
  - Quiet hours are evaluated in the school time zone, including a window that crosses midnight.
  - Cross-tenant policy rows are rejected.

**Priority and size:** P1, M.

**Closed-source dependency:** none for policy logic. Delivery happens in the notification service (see section 4).

## 4. Channel health: SMS, push and email delivery

**Canvas behaviour**
- **Channel types:** email, sms, push, plus a few others (`communication_channel.rb:63-69`). At most 100 channels per user (`:73`).
- **Bounce handling:** the retire threshold is 1, so a bouncing channel is flagged on the first hard bounce (`:71,492-493`). Reactivating resets the count (`:433-434`). Confirmation sends stop after more than two attempts or while bouncing (`:254-259`).
- **SMS in source:** direct SMS delivery is effectively disabled. Phone-number paths are cancelled, and only the gateway-email form falls back to email (`app/models/message.rb:1099-1115`).
- **Push:** push goes through a cloud topic service per registered endpoint, and an endpoint whose publish fails is destroyed (`message.rb:1119-1123`, `app/models/notification_endpoint.rb:21,38`).
- **Closed service:** when the account feature is on, delivery is handed to an external queue-backed service (`message.rb:757-758,776-800`, `lib/services/notification_service.rb:24`).
- **Email retries:** a transient SMTP "busy" error is not re-raised, and a bad-recipient error cancels the message (`message.rb:1058-1090`).

**BrightPath today: partial**
- **SMS:** an optional Africa's Talking client exists behind environment configuration (`backend/src/communication/sms/sms-sender.service.ts:37-49`). Config is `sms_settings` with provider, key, sender id and `daily_limit` (`schema.prisma:4149`). Consent, governance and recipient helpers are in `communication/sms/`.
- **WhatsApp:** `whatsapp_settings` exists (`schema.prisma:6107`). The tenant channel registry lists sms, whatsapp and email (`backend/src/exams-messages/message-channel-registry.helper.ts:6-9`).
- **Push:** FCM through firebase-admin (`backend/src/notifications/notification-push.service.ts:5,26`). Device tokens live in a `tenant_settings` JSON blob, capped at 10 per user (`notification-device-tokens.service.ts:7-9`). There is no device-token table.
- **Bounce/suppression:** missing (`bounce-model-count: 0`).

**Fit: ADAPT.**
- **Per-recipient channel health:** BrightPath needs `unreachable` and `opted_out` states per contact point, so that wrong-number or full-inbox parents do not waste paid SMS.
- **Fallback chain:** a configured order (push, then SMS, then email). WhatsApp stays a candidate only. Do not activate it by default, and treat any provider list as an example.
- **Shared phones:** record the contact owner, not the device user.

**Clean-room design**
- **Prisma:**
  - `contact_channels` (`tenant_id`, `school_id`, `user_id`, `type`, `address_hash`, `state` (`unverified|active|unreachable|opted_out`), `fail_count`, `last_failure_at`, `last_success_at`), unique `(tenant_id, user_id, type, address_hash)`.
  - `push_devices` (`tenant_id`, `user_id`, `token`, `platform`, `last_seen_at`) to replace the JSON blob.
  - `delivery_attempts` (`notification_id`, `channel`, `provider_status`, `attempted_at`, `error_class`) as the evidence trail.
- **Provider-agnostic port:** `ChannelProvider.send(...)` returns `delivered | transient | permanent | invalid_address`. Provider choice stays tenant configuration.
- **Endpoints:**
  - `POST /provider-callbacks/:channel` (public, signature verified, rate limited, idempotent by provider message id) to receive delivery receipts.
  - `GET /contact-channels?limit≤100`.
  - `POST /contact-channels/:id/reverify` with an `Idempotency-Key`.
- **Portal:** a delivery report per announcement (delivered, failed, unreachable) with a "fix contact" list for the front office.
- **Flutter:** in-app notification inbox as the zero-cost fallback; low-data push payloads carry an id only and fetch the body on open.
- **Offline:** notification inbox read-state sync only. No offline channel changes.
- **Tests:**
  - A permanent failure marks the channel unreachable and the next send skips it.
  - Three transient failures escalate to the fallback channel.
  - A replayed callback is idempotent.
  - The SMS daily limit stops sends and leaves the item queued.
  - A device-token ownership transfer evicts the old user.

**Priority and size:** P1, M.

**Closed-source dependency:** yes. Canvas hands production SMS and push to an external notification service (`app/models/message.rb:757-758,776-800`; `lib/services/notification_service.rb:24`). Its retry, throttling and receipt behaviour is not in the source. It is a candidate for black-box observation (REA), not source study.

## 5. Observer (guardian) alerts and thresholds

**Canvas behaviour**
- **Types:** the thresholded types are grade-high and grade-low for assignments and courses. The non-thresholded types are missing assignment, course announcement and institution announcement (`app/models/observer_alert_threshold.rb:25-33`).
- **Validation:**
  - One threshold per observer, student and type (`:42`).
  - The value must be an integer from 0 to 100 (`:43`).
  - A threshold is rejected for types that do not take one, and required for those that do (`:46-54`).
  - A "high" threshold must sit above the matching "low" threshold (`:63-75`).
  - The link between observer and student must still be active (`:31-45`).
- **Alerts:**
  - Alerts carry unread, dismissed and deleted states (`app/models/observer_alert.rb:39-40`).
  - A job creates missing-assignment alerts only for observers who set that threshold, and skips ones already raised (`observer_alert.rb:84-121`).
  - Alerts older than six months are deleted (`:80-82`).
- **API:** thresholds are managed by the observer (list, show, create, update, delete) in `app/controllers/observer_alert_thresholds_api_controller.rb:24-80`. The Android parent app has alerts and settings screens (`apps/parent/src/main/java/com/instructure/parentapp/features/alerts/settings/AlertSettingsViewModel.kt`).

**BrightPath today: missing**
- `observer-threshold-model-count: 0`.
- The closest model is `risk_alerts` (`schema.prisma:7939`). It is staff-facing, keyed on student with severity and acknowledgment, and has no guardian owner or threshold.
- `parent_alert` has no hit in `backend/src` or the schema.
- Guardian linkage exists (`backend/src/guardians/guardians-links.service.ts`, `backend/src/parents/parents-access-scope.helper.ts`).

**Fit: ADAPT.** This is the parent value proposition. The BrightPath trigger set should be school-shaped:
- low attendance (days absent in a term)
- fee balance overdue
- grade below a pass mark
- missing homework
- school announcements

Defaults are server-defined so a parent need not configure anything. The parent may only tighten or loosen the thresholds the school allows.

**Clean-room design**
- **Prisma:**
  - `guardian_alert_rules` (`tenant_id`, `school_id`, `guardian_user_id`, `student_id`, `alert_type`, `threshold` nullable, `active`, unique `(guardian_user_id, student_id, alert_type)`).
  - `guardian_alerts` (`tenant_id`, `school_id`, `guardian_user_id`, `student_id`, `alert_type`, `source_ref`, `state`, `created_at`, unique on `(rule_id, source_ref)` so a trigger fires once).
  - Retention: delete alerts after a configured period, for example one term.
- **Rules:**
  - The link guardian to student must be active and school-scoped at both create and fire time.
  - "High above low" ordering carries over.
  - Amount and percentage types need explicit units.
- **Endpoints:**
  - `GET/PUT /guardians/me/alert-rules?student_id` (bulk, ≤ 100).
  - `GET /guardians/me/alerts?cursor&limit≤100`.
  - `POST /guardians/me/alerts/:id/dismiss` (idempotent).
  - A server job evaluates rules after attendance close, grade release and invoice due.
- **Flutter:** an alert list per child with a settings screen (primary surface).
- **Portal:** read-only list plus school-side defaults.
- **Offline:** queue `dismiss_alert`. Rule changes may queue as allow-listed last-write-wins.
- **Tests:**
  - A guardian unlinked mid-term receives no alerts.
  - One trigger gives one alert, even on job rerun.
  - A rule for a student at another school is rejected.
  - Threshold ordering and range validation.
  - The alert body does not leak other students' data.

**Priority and size:** P1, M.

**Closed-source dependency:** none.

## 6. Account-wide notices

**Canvas behaviour**
- **Fields:** an account notice requires start, end, subject and message (`app/models/account_notification.rb:24`). End before start is rejected (`:58-60`).
- **Targeting:** it can target roles (`:73`, `:131-164`).
- **Display cycle:** a repeat interval of 1 to 48 months can re-show a dismissed notice (`:44`, `:185`).
- **Dismissal and ordering:** shown notices are current ones sorted by end date, newest first (`:89-95,198`).
- **Observer alert hook:** it can raise an institution-announcement alert for students and observers (`:64-84`).

**BrightPath today: missing.** `account-notice-model-count: 0`. Closest is school announcements. Platform-level notices (maintenance, term dates) have no model.

**Fit: ADAPT.** Useful for operator-to-all-schools notices (planned downtime, rule changes). Skip the display-cycle feature. Keep a `starts_at`/`ends_at` window, role audience, severity and per-user dismissal.

**Clean-room design**
- **Prisma:** a control-plane table `platform_notices` (closed catalogue class, per AGENTS.md rule 5; operator-only writes; `audience_roles`, `starts_at`, `ends_at`, `severity`, `subject`, `body`) plus `platform_notice_dismissals` (`tenant_id`, `user_id`, `notice_id`). Note tenant scope: a read is by tenant with server-derived scope.
- **Endpoints:** `GET /notices/active` (cached, ≤ 20 rows) and `POST /notices/:id/dismiss`. Operator CRUD stays in the operator surface.
- **Portal:** an MUI banner.
- **Flutter:** a dismissible card.
- **Offline:** cached read is fine. A dismiss can queue.
- **Tests:**
  - The window is honoured in the school time zone.
  - A dismissal is per user.
  - Role audience is enforced.
  - Tenants cannot create notices.

**Priority and size:** P2, S.

**Closed-source dependency:** none.

## 7. Calendar events, recurrence and timetable-like schedules

**Canvas behaviour**
- **Series:** events can belong to a series with a shared identifier and a recurrence rule. Bounded-only recurrence is enforced; indefinite unbounded series are rejected (`app/controllers/calendar_events_api_controller.rb:545`). A cap applies: 200 per request there (`:331`), 400 in the shared rule helper (`app/helpers/rrule_helper.rb:29`). Over the cap, the request errors (`calendar_events_api_controller.rb:598-601`).
- **Editing a series:** update takes a scope of one, all, or this-and-following (`:764-769`). A following-edit can split into a new series. Cancel takes a reason (`:841-853`). A non-recurring event can be converted to a series (`:822-824`).
- **All-day:** the all-day flag is derived from times (midnight-to-midnight) and stores a date (`app/models/calendar_event.rb:344-356`). A time zone can be recorded per event (`:470`).
- **Child events:** events can have child events per context (section, user) (`:80-81`).

**BrightPath today: partial**
- **Table:** `calendar_events` has `recurrence_pattern` JSON, `is_recurring`, `reminder_enabled`, `reminder_hours_before`, class/grade targets, `is_public_holiday`, `country_code`, and `meeting_url` (`schema.prisma:1051`). Reminders and attendees: `event_reminders` (`schema.prisma:7583`) and `event_attendees` with `response_status` (`schema.prisma:7566`).
- **Recurrence is stored only.** The service saves the pattern (`backend/src/calendar/calendar-events.service.ts:38-53`) and an update just sets `is_recurring = true` (`:154-156`). I found recurrence handling in only four files under `backend/src/calendar/` (grep for `recurrence_pattern|RRULE|rrule`); none expand it into occurrences.
- **Endpoints:** create/update/delete in `backend/src/calendar/calendar.controller.ts:56,93,132`; read, upcoming and detail in `calendar-events-read.controller.ts:55,83,99`.
- **Portal and Flutter:** portal pages under `apps/portal/src/pages/calendar/` (the portal tree also has a root `Calendar.tsx`); Flutter has a `timetable` feature (`apps/flutter/lib/features/timetable/`) but no calendar feature directory.
- **Timetable data:** `timetables` and `timetable_entries` (`schema.prisma:5285,5251`) are weekly period entries by day, separate from calendar events.
- **Date typing:** `start_date`/`end_date` are `@db.Date` and times are `@db.Time` (`schema.prisma:1051`), so events have no per-event time zone.
- **No school scope column.** `calendar_events` carries `organization_id` only.

**Fit: ADAPT.**
- **Term calendar:** school calendars are termly with holidays. Prefer a bounded recurrence (weekly until term end) tied to a term, not an open rule. Do not support unending series.
- **Editing scope:** keep one, this-and-following and all.
- **Timetable:** keep the timetable as its own model and project it into a read-only "my day" calendar feed. Do not duplicate timetable periods as events.
- Take the series cap idea.

**Clean-room design**
- **Prisma:** `calendar_event_series` (`tenant_id`, `school_id`, `term_id`, `rule` as a restricted weekly/daily structure, `until` required, `time_zone`) and `calendar_event_occurrences` (`series_id`, `starts_at`, `ends_at` as timestamptz, `state` (`active|cancelled`), `override_fields`, unique `(series_id, starts_at)`). Materialize occurrences on create, capped at about 200.
- **Endpoints:** `POST /calendar/series` (idempotency key; DTO checks `until ≤ term end`, count ≤ cap); `PATCH /calendar/occurrences/:id?scope=one|following|all`; `POST /calendar/occurrences/:id/cancel` with a reason. Reads are by window with `from`, `to` ≤ 92 days, `limit≤100`.
- **Portal:** an MUI calendar with a scope dialog on edit.
- **Flutter:** an agenda list that merges calendar occurrences with the day's timetable.
- **Offline:** cache the term's agenda read-only. Event authoring is online-only.
- **Tests:**
  - A series of exactly the cap is accepted and one over is rejected.
  - "Following" splits the series at the right occurrence.
  - Time zones and DST-free African zones both round-trip.
  - A cancelled occurrence is hidden from guardians.
  - Cross-school events are never returned.

**Priority and size:** P1, M.

**Closed-source dependency:** none.

## 8. Appointment groups (parent-teacher meeting booking)

**Canvas behaviour**
- **Structure:** an appointment group is a set of time slots (child events) that participants reserve. Slots must not overlap and must not end before they start (`app/models/appointment_group.rb:65-78`). Visibility is private or protected (`:64`). Group states are pending, active and deleted, and pending is invisible (`app/controllers/appointment_groups_controller.rb:120`). Publishing cannot be undone (`:329-332`).
- **Limits:** `participants_per_appointment`, `min_appointments_per_participant` and `max_appointments_per_participant` are optional (`appointment_group.rb:408-425`; controller `:153-163`). Individual slots can override the per-slot limit (`app/models/calendar_event.rb:640-650`).
- **Participants:** individuals or groups (`appointment_groups_controller.rb:180`). Observers may sign up when the group allows it (`:102`).
- **Reservation:** `calendar_event.rb:591-620` locks the slot and the participant row, so two people cannot take one slot. Rules enforced:
  - Only an eligible participant can book.
  - An optional "cancel my existing booking" switch applies, but a past booking cannot be cancelled.
  - The per-participant maximum is enforced.
  - A full slot is refused.
  - The same participant cannot book the same slot twice.
- **Notifications:** reserved and cancelled events notify both sides (`calendar_event.rb:506,532`).
- **Requiring action:** a participant "needs to sign up" while below their minimum and slots remain (`appointment_group.rb:408-417`).

**BrightPath today: missing.** `appointment-model-count: 0` from `grep -ciE '^model [a-z_]*(appointment|booking|meeting_slot)' backend/prisma/schema.prisma`. A repo-wide `grep -rliE 'appointment|parent.?teacher.?(meeting|conference)|meeting_slot|booking_slot'` over backend, portal and Flutter returned no meeting-booking code. Its hits were attendance, prefect and similar files, which I did not open. `meeting_url` on `calendar_events` is the only adjacent field. Parent-teacher threads exist as messaging, not as scheduled slots.

**Fit: ADOPT the concept, ADAPT the model.**
- **Single use:** the school runs one or two parent-teacher days a term. A parent books one slot per child with a class teacher, usually on a phone, often in a queue.
- **Slot count:** a small number of slots per teacher. Allow a walk-in (no booking) list for low-connectivity parents.
- **Keep:** no overlaps, limits and race-safe reservation.
- **Skip:** group sign-ups and the minimum-required nudge in v1.
- **Surfaces:** Flutter owns booking (parent) and the teacher's day sheet. The portal owns setup by the school and the printable schedule.

**Clean-room design**
- **Prisma:**
  - `meeting_sessions` (`tenant_id`, `school_id`, `term_id`, `title`, `state` (`draft|open|closed`), `max_bookings_per_guardian_per_student`, `opens_at`, `closes_at`).
  - `meeting_slots` (`session_id`, `teacher_user_id`, `starts_at`, `ends_at`, `capacity` default 1, `state`; DB exclusion constraint against overlap per teacher).
  - `meeting_bookings` (`slot_id`, `guardian_user_id`, `student_id`, `state` (`booked|cancelled|attended|no_show`), `idempotency_key`, unique active booking per `(slot_id, guardian, student)`).
- **Reservation:** transactional with a row lock on the slot, returning a conflict when full.
- **Endpoints:**
  - `POST /meetings/sessions` (staff) and `POST /meetings/sessions/:id/slots:bulk` (≤ 100).
  - `GET /meetings/sessions/:id/slots?teacher_id&cursor&limit≤100`.
  - `POST /meetings/slots/:id/book` with `Idempotency-Key` and a body of `student_id`.
  - `POST /meetings/bookings/:id/cancel`, rejected after `starts_at`.
  - The guardian-to-student link and the teacher-to-class link are verified server-side for every call.
- **Notifications:** confirm to both sides, reminder 24 hours before through the digest-exempt "urgent" class.
- **Portal:** MUI session setup, slot generator by teacher, and a printable roster.
- **Flutter:** slot picker per child and a "my bookings" list.
- **Offline:** show cached booked slots read-only. Booking and cancelling need connectivity, because a slot is a contended resource. Queue nothing. A replay of the same key is safe if the call is retried.
- **Tests:**
  - 50 concurrent bookings for one slot yield exactly one.
  - Retrying with the same key returns the original booking.
  - A guardian of another child or another school cannot book.
  - The per-student limit is enforced.
  - Cancelling after start fails.
  - Overlapping slots for one teacher are rejected by the DB.

**Priority and size:** P1, L.

**Closed-source dependency:** none in Canvas source for the model. Roll Call attendance appears in this checkout only as a flag on assignments (`app/models/submission.rb:3665`), so there is no attendance source to study. That is outside this domain.

## Top 5 to build next

1. **Announcement scheduling and read receipts (section 2, P0, M).** Fix the hardcoded publish-now at `communication-announcement-input.helper.ts:22-23` and add receipts. A school needs this in week one.
2. **Parent-teacher meeting booking (section 8, P1, L).** Most visible parent feature in a first term, and nothing exists to extend.
3. **Guardian alert rules for attendance, fees and grades (section 5, P1, M).** The reason parents install the app. It builds on existing guardian links.
4. **Channel health and delivery reports with a push, SMS, email fallback (section 4, P1, M).** It saves paid SMS and shows the front office who was not reached. Observe the closed Canvas notification service by REA rather than studying source.
5. **Notification frequency policy with quiet hours and an urgent class (section 3, P1, M).** It lowers SMS and data cost. The quiet-hours helper already exists but is not applied (`notification-prefs.util.ts:49-51`).

Calendar series (section 7) and platform notices (section 6) come next. Per-participant inbox state (section 1) can be folded into whichever messaging slice is touched first.

## Open questions

- Whether `announcements` and `calendar_events` should gain a `school_id` per ADR-006, or whether `organization_id` already serves as the school scope. I did not read ADR-006.
- I did not grep every portal and Flutter file for announcements and calendar screens; the status above rests on the listed files.

```json
{
  "status": "done",
  "summary": "Read-only clean-room study of Canvas communication, calendar and notifications versus BrightPath. 8 capabilities mapped; BrightPath has inbox, announcements, calendar events, SMS/FCM and preference tables, but lacks announcement scheduling/read receipts, appointment booking, guardian alert thresholds, digests, channel bounce handling and platform notices. No files were written.",
  "claims": [
    {
      "kind": "fact",
      "claim": "Canvas caps group conversation size via a configurable setting defaulting to 100 (conversation.rb:160-161)",
      "evidence_command": "grep -n 'max_group_conversation_size' -A4 app/models/conversation.rb",
      "evidence_log_line": "app/models/conversation.rb:160"
    },
    {
      "kind": "fact",
      "claim": "Canvas ConversationBatch delivers to recipients in fixed chunks of 25 (conversation_batch.rb:42)",
      "evidence_command": "sed -n 40,80p app/models/conversation_batch.rb (grep of ConversationBatch deliver)",
      "evidence_log_line": "app/models/conversation_batch.rb:42"
    },
    {
      "kind": "fact",
      "claim": "Canvas notification frequencies are immediately, daily, weekly, never (notification.rb:132-135)",
      "evidence_command": "grep -rnE 'FREQ_|daily|weekly' app/models/notification.rb",
      "evidence_log_line": "app/models/notification.rb:133"
    },
    {
      "kind": "fact",
      "claim": "Canvas communication channels are marked unreachable after a single hard bounce",
      "evidence_command": "grep -n \"channel retirement threshold\" app/models/communication_channel.rb",
      "evidence_log_line": "app/models/communication_channel.rb:71"
    },
    {
      "kind": "fact",
      "claim": "Canvas production notification delivery can be handed to an external notification service (message.rb:757-758, lib/services/notification_service.rb:24): closed-service candidate for REA",
      "evidence_command": "grep -n 'class NotificationService' -r app/services lib",
      "evidence_log_line": "lib/services/notification_service.rb:24"
    },
    {
      "kind": "fact",
      "claim": "Canvas observer alert types include grade high/low thresholds and non-threshold types",
      "evidence_command": "sed -n 25,38p app/models/observer_alert_threshold.rb",
      "evidence_log_line": "app/models/observer_alert_threshold.rb:25"
    },
    {
      "kind": "fact",
      "claim": "Canvas appointment reservation refuses a full slot (calendar_event.rb:591-620)",
      "evidence_command": "sed -n 591,660p app/models/calendar_event.rb",
      "evidence_log_line": "app/models/calendar_event.rb:591"
    },
    {
      "kind": "fact",
      "claim": "Canvas caps recurring event creation per request",
      "evidence_command": "grep -rn 'recurring event limit' app lib",
      "evidence_log_line": "app/controllers/calendar_events_api_controller.rb:331"
    },
    {
      "kind": "finding",
      "claim": "BrightPath announcement create path hardcodes publish-now, so scheduling/drafts cannot be created (communication-announcement-input.helper.ts:22-23)",
      "evidence_command": "sed -n 5,30p backend/src/communication/communication-announcement-input.helper.ts",
      "evidence_log_line": "    publish_at: new Date(),"
    },
    {
      "kind": "finding",
      "claim": "BrightPath has no announcement read-receipt model",
      "evidence_command": "grep -ciE '^model announcement_(reads|receipts|views)' backend/prisma/schema.prisma",
      "evidence_log_line": "ann-read-model-count: 0"
    },
    {
      "kind": "finding",
      "claim": "BrightPath has no appointment/booking/meeting-slot model",
      "evidence_command": "grep -ciE '^model [a-z_]*(appointment|booking|meeting_slot)' backend/prisma/schema.prisma",
      "evidence_log_line": "appointment-model-count: 0"
    },
    {
      "kind": "finding",
      "claim": "BrightPath has no guardian alert threshold model",
      "evidence_command": "grep -ciE '^model [a-z_]*(alert_threshold|observer_alert|guardian_alert)' backend/prisma/schema.prisma",
      "evidence_log_line": "observer-threshold-model-count: 0"
    },
    {
      "kind": "finding",
      "claim": "BrightPath has no channel bounce/suppression model",
      "evidence_command": "grep -ciE '^model [a-z_]*(bounce|suppression)' backend/prisma/schema.prisma",
      "evidence_log_line": "bounce-model-count: 0"
    },
    {
      "kind": "finding",
      "claim": "BrightPath has no account-wide notice model",
      "evidence_command": "grep -ciE '^model [a-z_]*(account_notification|system_notice|site_banner)' backend/prisma/schema.prisma",
      "evidence_log_line": "account-notice-model-count: 0"
    },
    {
      "kind": "finding",
      "claim": "BrightPath quiet-hours suppression is not applied because the preferences table lacks the columns",
      "evidence_command": "sed -n 44,56p backend/src/notifications/notification-prefs.util.ts",
      "evidence_log_line": "  // Quiet-hours suppression intentionally NOT applied: the table has no"
    },
    {
      "kind": "fact",
      "claim": "BrightPath device tokens are stored per user in tenant_settings JSON, capped at 10, not in a table",
      "evidence_command": "sed -n 5,16p backend/src/notifications/notification-device-tokens.service.ts",
      "evidence_log_line": "// `device_tokens_<userId>`. Capped at 10 tokens per user (newest"
    },
    {
      "kind": "fact",
      "claim": "BrightPath wires Africa's Talking as an SMS sender",
      "evidence_command": "grep -rnE \"provider|africastalking|twilio\" backend/src/communication/sms/*.ts",
      "evidence_log_line": "backend/src/communication/sms/sms-sender.service.ts:37:  africastalking: AfricasTalkingClient | null = null;"
    },
    {
      "kind": "fact",
      "claim": "BrightPath calendar_events stores a recurrence_pattern JSON and is_recurring flag; service only persists it",
      "evidence_command": "grep -nE 'recurrence|is_recurring' backend/src/calendar/calendar-events.service.ts backend/src/calendar/calendar-event-mapping.helper.ts",
      "evidence_log_line": "calendar/calendar-events.service.ts:53:          is_recurring: !!event.recurrence,"
    },
    {
      "kind": "fact",
      "claim": "BrightPath conversation messages carry an offline-send idempotency key (client_message_id)",
      "evidence_command": "grep -nE 'Idempotency|idempotency|client_message_id' backend/src/messages/messages-send.service.ts",
      "evidence_log_line": "94:            client_message_id: dto.clientMessageId || null,"
    }
  ],
  "changed_files": [],
  "commits": [],
  "open_questions": [
    "Should announcements and calendar_events gain a school_id per ADR-006, or does organization_id already serve as the school scope? ADR-006 was not read in this session.",
    "Portal and Flutter screens for announcements and calendar were identified by file listing only, not read in depth."
  ]
}
```
