## Summary

I inventoried the places where open Canvas holds only an integration point and the real behaviour is closed (Instructure service or LTI tool). This was a shallow, read-only pass using greps. I did not read most contract bodies, so the "contract" notes below are hints, not full API shapes. For BrightPath I confirmed that attendance, fees, M-Pesa, transport, hostel, AI and LTI models or code exist or don't, but I did not check how complete each is. I did not search BrightPath for report cards or class position, and I did not check fee/transport completeness. Grants and authorization lessons are already in docs/product/LMS_LESSONS_CANVAS_BLACKBOARD_2026-10-09.md and are not repeated here.

## Table

capability | BrightPath status | fit | priority | size
Roll Call attendance | partial: native attendance models exist | SKIP the tool, keep our own | P0 (own build) | M
New Quizzes (quiz LTI) | not checked | ADAPT, observe | P2 | L
Studio (media) | not checked | SKIP | P3 | S
Data services (Data 2) | not checked | SKIP | P3 | M
Mastery Connect | not checked | SKIP | P3 | S
Catalog | not checked | SKIP | P3 | S
Credentials/badges | not checked | SKIP | P3 | S
Impact (Pendo) | not checked | SKIP | P3 | S
AI (conversations, embeddings) | partial: AI settings only | ADAPT, later | P3 | L
Fees, M-Pesa, transport, hostel | partial: models exist, completeness unchecked | ours to build | P0 | L

## Per capability

### 1. Roll Call attendance
1. Canvas behaviour: attendance is a special assignment identified only by a fixed title. See `abstract_assignment.rb:73` and `:4100-4101`. `submission.rb:3665` treats it as a special case. The Android client has `AttendanceAPI.kt` with GET and POST on `statuses`, PUT on `statuses/{statusId}`, and a delete. There is also a `RollCallInterceptor.kt` that rewrites request headers to JSON. So the real attendance service is a separate closed host, reached through an external-tool assignment.
2. BrightPath today: partial. Models exist at `backend/prisma/schema.prisma:368`, `:839`, `:866` and `:892`.
3. Fit: SKIP, because we own attendance. Teachers mark it on native Flutter and parents read it on mobile.
4. Design: reuse our existing attendance models, scoped by tenant_id and school (ADR-006). An effectful POST needs an idempotency key. Marking can be an offline queued allow-listed operation, but not as a generic HTTP write. Tests: idempotent replay, and tenant/school isolation.
5. Priority: P0, size M, for the own build.
6. Closed dependency: yes, Roll Call. Observation plan: in a trial course the owner is authorised to use, open the attendance tool. Capture the launch, the network calls to the `statuses` paths, and the offline behaviour. Passive observation only.

### 2. New Quizzes
1. Canvas behaviour: quiz LTI is detected through the external tool's tool id. See `abstract_assignment.rb:179-191`, `:261`, `:4078-4079`, and `context_external_tool.rb:131` and `:1259`. Grade passback is the contract. Quiz content lives in the closed tool.
2. BrightPath: not checked. I did not run a grep for it.
3. Fit: ADAPT, owned by the portal.
4. Design: a native quiz model is out of scope for this pass.
5. Priority: P2, size L.
6. Closed dependency: yes. Observation plan: in an authorised course, build a quiz and take it. Capture the LTI launch parameters, the score callback, and the autosave calls and local storage on a poor connection.

### 3. Studio
1. Canvas behaviour: only a tool lookup exists, `course.rb:4949-4954`. Variable expansion at `lib/lti/variable_expander.rb:1206-1215` shows an embed-improvements flag. Media is closed.
2. BrightPath: not checked.
3. Fit: SKIP, because video is costly on mobile data.
4. Design: none.
5. Priority: P3, size S.
6. Closed dependency: yes. Observation plan: upload a short clip in an authorised account and capture the embed and upload calls.

### 4. Data 2 / data services
1. Canvas behaviour: `config/routes.rb:3268-3271` defines create, show, update and index/destroy for accounts. `app/controllers/lti/data_services_controller.rb:122`, `:163`, `:175`, `:193`, `:202`, `:213`, `:219` and `:223` show it forwards to a closed service using a signed JWT. The pipeline and warehouse are closed.
2. BrightPath: not checked.
3. Fit: SKIP. Schools need simple term reports, not a warehouse.
4. Design: none.
5. Priority: P3, size M.
6. Closed dependency: yes. Observation plan: view the admin analytics page and capture only the request shapes.

### 5. Mastery Connect
1. Canvas behaviour: one check on an external-data key at `context_modules_controller.rb:779`.
2. BrightPath: not checked.
3. Fit: SKIP.
4. Design: none.
5. Priority: P3, size S.
6. Closed dependency: yes, with no further observation plan needed.

### 6. Catalog
1. Canvas behaviour: only an account setting, `account.rb:400`, defaulting to off.
2. BrightPath: not checked.
3. Fit: SKIP.
4. Design: none.
5. Priority: P3, size S.
6. Closed dependency: yes, not worth observing.

### 7. Credentials/badges and Impact
1. Canvas behaviour: I found only locale and unrelated references for credentials. In the Android student app, `apps/student/build.gradle:108` and `:133` carry a Pendo token build field. This is analytics, which fits Impact.
2. BrightPath: not checked.
3. Fit: SKIP. Third-party analytics would also add data cost on shared phones.
4. Design: none.
5. Priority: P3, size S.
6. Closed dependency: Impact, probable but not confirmed. Observe nothing.

### 8. AI features
1. Canvas behaviour: models exist for `ai_conversation.rb` (it validates a `llm_conversation_id`, line 27, so the LLM runs outside the repo), `ai_experience.rb`, and embeddings for announcements, assignments, discussion topics and wiki pages. The embeddings migration is `db/migrate/20230901164455_add_embeddings.rb`.
2. BrightPath: partial. The grep found `backend/src/ai/ai-settings.store.spec.ts` and `backend/src/settings/dto/settings.dto.ts`. Neither is a feature.
3. Fit: ADAPT later. Teacher assistance is more useful than student chat.
4. Design: none yet.
5. Priority: P3, size L.
6. Closed dependency: the model service is closed. Observation plan: in an authorised account, open the AI feature and capture the calls and what is stored locally.

## Canvas has no analogue for these (BrightPath already has models for most)
- Fees and invoices: `backend/prisma/schema.prisma:2249` (fee_structures), `:2790` (invoices), `:6870` (fee_reminder_rules).
- M-Pesa: `backend/prisma/schema.prisma:3297` (mpesa_settings).
- Payments and plans: `:3597` (payments), `:6434` (payment_plans).
- Transport: `:5393`, `:5458`, `:5604`.
- Hostel and boarding: `:2468` (hostel_allocations), `:949` (bed_allocations).
- Feeding logs: `:2282`.
- Termly report cards with class position: not checked. My one grep for class position matched only `0_baseline/migration.sql`, and I found no report-card model. Treat this as unresolved.

## Top 5 to build next
1. Mobile attendance marking and parent view (P0).
2. Fee statements and M-Pesa collection (P0).
3. Termly report cards with class position, after confirming what exists.
4. Transport and boarding notices to parents.
5. A native quiz, or an observed LTI quiz, later.

```json
{"status": "partial", "summary": "Shallow read-only inventory of closed Canvas capabilities with observation plans; BrightPath coverage for most items was not checked.", "claims": [{"kind": "fact", "claim": "Canvas models Roll Call as an assignment with a fixed title", "evidence_command": "grep -n -i \"roll_call\\|rollcall\" app/models/abstract_assignment.rb app/models/submission.rb", "evidence_log_line": "app/models/abstract_assignment.rb:73:  ROLLCALL_ASSIGNMENT_TITLE = \"Roll Call Attendance\""}, {"kind": "fact", "claim": "Canvas routes data services to a controller that forwards to a closed service", "evidence_command": "grep -n -i \"data_services\" config/routes.rb lib/token_scopes.rb", "evidence_log_line": "config/routes.rb:3268:    scope(controller: \"lti/data_services\") do"}, {"kind": "fact", "claim": "Canvas catalog is only an account setting defaulting to off", "evidence_command": "grep -n -i catalog app/models/account.rb", "evidence_log_line": "400:  add_setting :enable_course_catalog, boolean: true, root_only: true, default: false"}, {"kind": "fact", "claim": "BrightPath has M-Pesa settings model", "evidence_command": "grep -n \"^model .*\\(fee\\|report\\|bed\\|transport\\|route\\|mpesa\\|payment\\|rank\\|position\\)\" -i backend/prisma/schema.prisma", "evidence_log_line": "3297:model mpesa_settings {"}, {"kind": "fact", "claim": "BrightPath has an attendance model", "evidence_command": "grep -n \"^model .*\\(report_card\\|attendance\\|boarding\\|hostel\\)\" -i backend/prisma/schema.prisma", "evidence_log_line": "839:model attendance {"}], "changed_files": [], "commits": [], "open_questions": ["Does BrightPath have report cards with class position? My grep found only the baseline migration, not a model.", "BrightPath coverage for quizzes, Studio, Data 2, Mastery Connect, Catalog, Credentials, Impact and AI was not checked."]}
```
