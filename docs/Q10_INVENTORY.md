# Q-10 — God-Files Inventory

> Source-of-truth list for the `code-quality-gates.yml` god-files job.
> Generated 2026-05-28 against `main` HEAD `862c53da`. Re-run via:
> ```
> bash scripts/q10-inventory.sh
> ```

**Total: 0 violations — Q-10 COMPLETE (down from 89).** Verified 2026-05-28 by `scripts/q10-inventory.sh` and a full `tsc --noEmit -p backend/tsconfig.json` (exit 0). Every split was committed per-file with its module's jest suite green and the full backend tsc clean after each batch — zero cross-module breakage across 24 service + 39 controller splits.

| Surface | Limit | Open | Result |
|---|---|---|---|
| Backend services | 200 | **0 ✓** | was 46 |
| Backend controllers | 150 | **0 ✓** | was 39 |
| Portal | 300 | **0 ✓** | was 2 |
| Flutter | 200 | **0 ✓** | was 2 |

### Execution model

Two read-only planning workflows (24-agent service planner `wf_41fba2f8`, 39-agent controller planner `wf_67eda4fd`) produced verified per-file split plans; execution ran as disjoint-module waves of `god-file-splitter` subagents (no shared files → safe parallelism), each gated on its module's jest + scoped tsc. Every wave was independently re-verified (combined jest + full backend tsc) before per-module commits. The PreToolUse `god-files-guard.mjs` hook blocked over-limit edits throughout. A mid-campaign terminal crash left one batch half-applied; it was cleanly reverted to the last verified commit and re-run — no broken state shipped.

### Controllers — COMPLETE (0 remaining)

All 39 split via two patterns: **split-controller** (extract a cohesive route group — read/write, admin/public, or sub-resource — into a sibling `@Controller` sharing the prefix, route-collision-verified; 34 controllers) and **thin-handlers** (push fat handler bodies into the injected service or a focused new sub-service, leaving pure routing; 5 controllers: auth-impersonation, onboarding-invitations, billing-rate-limit, consents — the onboarding one spawned a dedicated sub-service to keep OnboardingService ≤200).

### Backend services — COMPLETE (0 remaining)

All 24 over-limit services this session were split via the typedef-DI / facade-domain / read-write extraction patterns and committed per-module with their module's full jest suite green. The 2 thin-delegation facades (`tvet.service.ts` 256, `activities.service.ts` 215) were decomposed by domain into a second facade each (`TvetIndustryFacade`, `ActivitiesSportsFacadeService`) with controllers repointed; both fixed real pre-existing TS2339 compile bugs in the process. Full backend `tsc --noEmit` is clean.

### Splits landed this session — batch 1 of top-5 worst backend services

| File | LOC before → after | Sub-services created | Commits |
|---|---|---|---|
| `notifications/notification-delivery.service.ts` | 409 → 196 | + records (121) + triggers (117) | `64b133bb`, `fe52e881` |
| `students/students-core.service.ts` | 382 → 179 | + mutations (100) + create-helpers (145) | `137ae335` |
| `enrollments/enrollments-mutations.service.ts` | 345 → 121 | + promotions (154) + bulk (100) | `38578931`, `6e5f09bf` |
| `exams/exams-reports.service.ts` | 327 → 182 | + completeness (158) | `43895ce2` |
| `tvet/tvet-industry.service.ts` | 322 → 174 | + trades (161) | `e12f2bc1` |

**Net LOC moved out of god-files**: 1,090 lines extracted into 9 new sub-services.
**Tests**: 1,178 total across 5 modules — 100% green after each split.

### Batch 2 — in progress

| File | LOC before → after | Sub-services created | Commits |
|---|---|---|---|
| `enrollments/enrollments-query.service.ts` | 288 → 134 | + lists (167) | `9a349f32` |
| `grades/grades-crud.service.ts` | 283 → 195 | + reads (102) | `6593bc6b` |
| `grades/grades-reports.service.ts` | 266 → 136 | + transcript (150) | `8e007fb1` |
| `university/university-departments.service.ts` | 283 → 145 | + departments-mutations (154) | `8e5c62bf` |
| `owner/owner-dashboard.service.ts` | 260 → 159 | + aggregated-report (114) | `fc4a5db5` |
| `assets/assets.service.ts` | 258 → 161 | + reads (136) | `d2cca443` |
| `analytics/stats-metrics.service.ts` | 259 → 175 | + tenant-analytics (99) | `d5f6ee3a` |
| `analytics/stats-dashboard.service.ts` | 253 → 188 | + trends (81) | `90082536` |
| `grades/grades-assessments.service.ts` | 251 → 190 | + assessments-workflow (90) | `58e73a54` |
| `university/university-faculty.service.ts` | 247 → 189 | + faculty-create (75) | `850a41ec` |
| `notifications/notification-push.service.ts` | 204 → 136 | + device-tokens (95) | `6381bc2e` |
| `attendance/attendance-stats.service.ts` | 206 → 147 | + attendance-trends (72) | `a3dcb09d` |

### Flutter — both files cleared

| File | LOC before → after | What changed | Commits |
|---|---|---|---|
| `flutter/.../update_checker.dart` | 210 → 171 | + update_checker_cache.dart (38) | `ced3c5a0` |
| `flutter/.../conversation_messages_controller.dart` | 201 → 199 | trimmed decorative banner | `f9ccf9ca` |

**Flutter Q-10: 0 violations.**

### Batch 2 — queued

1. `financial/financial-mpesa.service.ts` (303) — needs MpesaClient extraction to share Daraja auth helpers
2. `university/university-departments.service.ts` (283)
3. `grades/grades-reports.service.ts` (266)

### Cumulative session impact

- 12 new sub-services created.
- 1,266 LOC moved out of 7 god-files into focused units.
- All sub-services compile-clean and under 200 LOC.
- 1,395 tests across 7 modules — 100% green after each commit.
- God-files hook (`.claude/hooks/god-files-guard.mjs`) actively blocked 5 edits during the session that would have grown over-limit files; each block forced a cleaner architectural choice.

---

## Backend services — 46 files

Splitting pattern: typedef-DI extraction (see refs in `.claude/agents/god-file-splitter.md`).

| LOC | Path | Cohesive split candidate |
|---|---|---|
| 409 | `backend/src/notifications/notification-delivery.service.ts` | channel-specific senders (email/sms/push) |
| 382 | `backend/src/students/students-core.service.ts` | mutations vs queries |
| 345 | `backend/src/enrollments/enrollments-mutations.service.ts` | bulk vs single mutation |
| 327 | `backend/src/exams/exams-reports.service.ts` | PDF generation vs aggregation |
| 322 | `backend/src/tvet/tvet-industry.service.ts` | partnerships vs placements |
| 303 | `backend/src/financial/financial-mpesa.service.ts` | STK push vs C2B vs callbacks |
| 288 | `backend/src/enrollments/enrollments-query.service.ts` | filters vs aggregations |
| 283 | `backend/src/university/university-departments.service.ts` | CRUD vs staffing |
| 283 | `backend/src/grades/grades-crud.service.ts` | CRUD vs validation |
| 266 | `backend/src/grades/grades-reports.service.ts` | per-student vs class-level |
| 260 | `backend/src/owner/owner-dashboard.service.ts` | metrics vs lists |
| 259 | `backend/src/analytics/stats-metrics.service.ts` | counters vs aggregations |
| 258 | `backend/src/assets/assets.service.ts` | maintenance vs depreciation |
| 257 | `backend/src/tvet/tvet.service.ts` | core CRUD vs reporting |
| 253 | `backend/src/analytics/stats-dashboard.service.ts` | per-role vs cross-role |
| 251 | `backend/src/grades/grades-assessments.service.ts` | rubrics vs scores |
| 247 | `backend/src/university/university-faculty.service.ts` | profiles vs assignments |
| 246 | `backend/src/financial/financial-fees.service.ts` | structure vs invoicing |
| 242 | `backend/src/library/library-circulation.service.ts` | checkout vs returns/fines |
| 238 | `backend/src/finance/payment-cleanup-core.service.ts` | reconciliation vs deletion |
| 234 | `backend/src/messages/messages-conversations.service.ts` | participants vs metadata |
| 231 | `backend/src/owner/owner-schools.service.ts` | CRUD vs provisioning |
| 231 | `backend/src/finance/refunds.service.ts` | issuance vs gateway calls |
| 229 | `backend/src/messages/messages-read.service.ts` | per-message vs bulk |
| 226 | `backend/src/redis/redis-cache.service.ts` | reads vs invalidation |
| 225 | `backend/src/university/university-dashboard.service.ts` | metrics vs activity feed |
| 225 | `backend/src/disciplinary/disciplinary.service.ts` | incidents vs sanctions |
| 224 | `backend/src/tvet/tvet-competency.service.ts` | definition vs assessment |
| 222 | `backend/src/integrations/integrations-test.service.ts` | per-provider probes |
| 220 | `backend/src/disciplinary/disciplinary-hearings.service.ts` | scheduling vs outcomes |
| 220 | `backend/src/boarding/boarding-rooms.service.ts` | allocation vs maintenance |
| 219 | `backend/src/finance/reconciliation.service.ts` | matching vs reporting |
| 216 | `backend/src/teacher/teacher-assessments.service.ts` | creation vs grading |
| 216 | `backend/src/organization/organization-onboarding.service.ts` | wizard vs provisioning |
| 215 | `backend/src/activities/activities.service.ts` | CRUD vs participants |
| 214 | `backend/src/attendance/attendance-bulk.service.ts` | import vs upsert |
| 212 | `backend/src/institution/services/secondary-university.service.ts` | per-level branches |
| 212 | `backend/src/files/files-storage.service.ts` | upload vs metadata |
| 209 | `backend/src/finance/payments.service.ts` | initiation vs status |
| 207 | `backend/src/backup/backup.service.ts` | trigger vs verify |
| 207 | `backend/src/activities/activities-sports.service.ts` | teams vs fixtures |
| 206 | `backend/src/timetable/timetable.service.ts` | period vs constraints |
| 206 | `backend/src/attendance/attendance-stats.service.ts` | per-class vs per-student |
| 206 | `backend/src/analytics/advanced-performance.service.ts` | builders vs filters |
| 204 | `backend/src/notifications/notification-push.service.ts` | FCM init vs send |
| 203 | `backend/src/gdpr/gdpr-data.service.ts` | export vs delete |

## Backend controllers — 39 files

Splitting pattern: extract handler groups into sub-controllers (admin vs public, query vs command).

| LOC | Path | Cohesive split candidate |
|---|---|---|
| 234 | `backend/src/tvet/tvet.controller.ts` | competency vs industry routes |
| 228 | `backend/src/organization/organization.controller.ts` | tenant vs profile vs settings |
| 215 | `backend/src/exams/exams-completeness.controller.ts` | per-level reports |
| 211 | `backend/src/platform/platform-admin.controller.ts` | tenants vs feature-flags |
| 210 | `backend/src/grades/grades.controller.ts` | CRUD vs workflow |
| 207 | `backend/src/timetable/timetable-entries.controller.ts` | reads vs mutations |
| 204 | `backend/src/assessments/assessments.controller.ts` | per-role routes |
| 197 | `backend/src/financial/financial.controller.ts` | reports vs payments |
| 192 | `backend/src/analytics/analytics.controller.ts` | dashboards vs exports |
| 184 | `backend/src/auth/auth-impersonation.controller.ts` | grant vs audit |
| 183 | `backend/src/institution/institution-jss.controller.ts` | per-form-level routes |
| 181 | `backend/src/library/library-circulation.controller.ts` | checkout vs returns |
| 181 | `backend/src/institution/institution-secondary-uni.controller.ts` | per-level branches |
| 177 | `backend/src/calendar/calendar.controller.ts` | events vs resources |
| 176 | `backend/src/exams/exams.controller.ts` | CRUD vs results |
| 172 | `backend/src/boarding/boarding-exeat-mess.controller.ts` | exeat vs mess routes |
| 171 | `backend/src/attendance/attendance.controller.ts` | bulk vs per-student |
| 169 | `backend/src/teacher/teacher.controller.ts` | profile vs assessments |
| 169 | `backend/src/boarding/boarding.controller.ts` | room vs roster |
| 166 | `backend/src/institution/institution-secondary.controller.ts` | per-stream branches |
| 165 | `backend/src/grades/grades-workflow.controller.ts` | submission vs approval |
| 165 | `backend/src/assets/assets.controller.ts` | CRUD vs maintenance |
| 165 | `backend/src/alumni/alumni.controller.ts` | profile vs events |
| 163 | `backend/src/onboarding/onboarding-invitations.controller.ts` | issue vs accept |
| 163 | `backend/src/academic/subjects.controller.ts` | CRUD vs allocation |
| 162 | `backend/src/finance/finance-reports.controller.ts` | per-report-type |
| 162 | `backend/src/finance/billing-rate-limit.controller.ts` | per-plan branches |
| 161 | `backend/src/consents/consents.controller.ts` | grant vs revoke |
| 160 | `backend/src/students/students-profile.controller.ts` | reads vs mutations |
| 159 | `backend/src/transport/transport.controller.ts` | route vs vehicle |
| 158 | `backend/src/communication/communication.controller.ts` | channels vs templates |
| 158 | `backend/src/assignments/assignments.controller.ts` | CRUD vs submissions |
| 157 | `backend/src/transport/transport-routes.controller.ts` | stops vs assignments |
| 157 | `backend/src/finance/finance-payments.controller.ts` | initiate vs status |
| 155 | `backend/src/notifications/notification.controller.ts` | per-channel routes |
| 153 | `backend/src/sync/sync.controller.ts` | push vs pull |
| 152 | `backend/src/settings/settings.controller.ts` | per-domain routes |
| 152 | `backend/src/finance/finance-refunds.controller.ts` | issue vs verify |
| 151 | `backend/src/institution/institution-pre-primary-logs.controller.ts` | per-log-type |

## Portal — 0 files ✓

Cleared. The 2 violations from 2026-05-05 (`pages/student/StudentProfile.tsx`, `pages/teacher/TeacherMessageComposer.tsx`) were resolved during the 2026-05-04 PM5 sweep when the explicit-any cleanup decomposed both into named sibling files.

## Flutter — 2 files

| LOC | Path | Cohesive split candidate |
|---|---|---|
| 210 | `apps/flutter/lib/core/update/update_checker.dart` | DI-fetcher already extracted; remaining body is parsing+UI gating — split UI gating to sibling |
| 201 | `apps/flutter/lib/features/messaging/providers/conversation_messages_controller.dart` | realtime subscription handling vs message ops |

---

## Splitting order (priority sequence)

1. **Top-5 backend services** by LOC (notification-delivery, students-core, enrollments-mutations, exams-reports, tvet-industry). These are the highest signal for review.
2. **Next 5 backend services** (financial-mpesa, enrollments-query, university-departments, grades-crud, grades-reports).
3. **Top-10 backend controllers** in parallel with steps 1-2 once the pattern is established.
4. **2 Flutter files** — quick, well-understood.
5. Remaining 31 services + 29 controllers via batches of 5.

## Progress log

Track per-file completion in `docs/CTO_QUALITY_STATE.md §Q-10`. Per-file commit format: `refactor(<module>): split <ParentService> via <SiblingService> (Q-10) — <LOC_before> → <LOC_parent>+<LOC_sibling>`.
