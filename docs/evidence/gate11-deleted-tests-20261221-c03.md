# Gate [11] deleted declarations — continuation c03

Status: DONE. Continuation c03: exactly the six assigned files, in supplied order. Not completion of the 139-file programme.

Base: `6743a871c1499c1cf7385fac111bff9083cc9f2e`. Launch: `0ff3060c915a2bd9f4fa8607d38c026a0973b78b`. Branch: `test/gate11-deleted-tests-c03-20261222`.

Four totals classify declarations absent at launch; restored cases stay in DELETED WITHOUT REASON to preserve the before/after audit trail. Construction-only declarations are not behavioural folds. AST declarations count it.each/loop bodies once, not runtime rows. Unchanged retained declarations are listed separately.

Reviewed files: 6; left in c03: 0; FOLDED 14; RENAMED 3; DELETED WITH REASON 17; DELETED WITHOUT REASON 8; restored 8.

Detector count after: 175. Floor, detector, baselines and ratchets remain outside the edit scope.

## backend/src/grades/assessments/assessments.controller.spec.ts

Declarations: base 18; launch 12; current 12.

### Base declarations

- L45: GradesAssessmentsController > should be defined [occurrence 0]
- L55: GradesAssessmentsController > create > should delegate to gradesService.createAssessment [occurrence 0]
- L68: GradesAssessmentsController > findAll > should list assessments with filters [occurrence 0]
- L88: GradesAssessmentsController > findOne > should return assessment by id [occurrence 0]
- L104: GradesAssessmentsController > update > should update assessment [occurrence 0]
- L117: GradesAssessmentsController > update > threads the caller (sub + roles) for object-level auth [occurrence 0]
- L134: GradesAssessmentsController > remove > should delete assessment [occurrence 0]
- L147: GradesAssessmentsController > getStatistics > should return statistics [occurrence 0]
- L163: GradesAssessmentsController > updateStatus > should update status [occurrence 0]
- L175: GradesAssessmentsController > updateStatus > threads the caller (sub + roles) for object-level auth [occurrence 0]
- L195: GradesAssessmentsController > forwards only route-authorized roles to assessment operations [occurrence 0]
- L235: GradesAssessmentsController > create — falsy tenant/sub [occurrence 0]
- L246: GradesAssessmentsController > findAll — falsy tenant/sub [occurrence 0]
- L259: GradesAssessmentsController > findOne — falsy tenant/sub [occurrence 0]
- L269: GradesAssessmentsController > update — falsy tenant/sub [occurrence 0]
- L281: GradesAssessmentsController > remove — falsy tenant/sub [occurrence 0]
- L291: GradesAssessmentsController > getStatistics — falsy tenant/sub [occurrence 0]
- L301: GradesAssessmentsController > updateStatus — falsy tenant/sub [occurrence 0]

### Current declarations

- L56: GradesAssessmentsController > create > should delegate to gradesService.createAssessment [occurrence 0]
- L69: GradesAssessmentsController > findAll > should list assessments with filters [occurrence 0]
- L89: GradesAssessmentsController > findOne > should return assessment by id [occurrence 0]
- L105: GradesAssessmentsController > update > should update assessment [occurrence 0]
- L118: GradesAssessmentsController > update > threads the caller (sub + roles) for object-level auth [occurrence 0]
- L135: GradesAssessmentsController > remove > should delete assessment [occurrence 0]
- L148: GradesAssessmentsController > getStatistics > should return statistics [occurrence 0]
- L164: GradesAssessmentsController > updateStatus > should update status [occurrence 0]
- L176: GradesAssessmentsController > updateStatus > threads the caller (sub + roles) for object-level auth [occurrence 0]
- L196: GradesAssessmentsController > forwards only route-authorized roles to assessment operations [occurrence 0]
- L264: GradesAssessmentsController > %s — falsy tenant/sub is 403 Tenant context required and never reaches the service [occurrence 0]
- L274: GradesAssessmentsController > create — falsy tenant/sub forwards only the subject; the service derives the tenant [occurrence 0]

### Absent-at-launch dispositions

- Base L45 `should be defined` — DELETED WITH REASON. Construction is exercised by the surviving create delegation test, which calls the injected controller and asserts the returned assessment and exact service arguments.
  Surviving test: `backend/src/grades/assessments/assessments.controller.spec.ts:56` — GradesAssessmentsController > create > should delegate to gradesService.createAssessment.
- Base L235 `create — falsy tenant/sub` — RENAMED. The renamed test still invokes create with falsy claims and now asserts the typed service refusal and exact empty-subject delegation instead of swallowing an error.
  Surviving test: `backend/src/grades/assessments/assessments.controller.spec.ts:274` — GradesAssessmentsController > create — falsy tenant/sub forwards only the subject; the service derives the tenant.
- Base L246 `findAll — falsy tenant/sub` — FOLDED. The tenantRoutes row invokes the same handler with falsy identity using its current DTO signature and asserts ForbiddenException plus zero service calls; the original findAll extra positional arguments were not its real signature.
  Surviving test: `backend/src/grades/assessments/assessments.controller.spec.ts:264` — GradesAssessmentsController > %s — falsy tenant/sub is 403 Tenant context required and never reaches the service. Row: findAllAssessments.
- Base L259 `findOne — falsy tenant/sub` — FOLDED. The tenantRoutes row invokes the same handler with falsy identity and asserts ForbiddenException plus zero calls to every service mock.
  Surviving test: `backend/src/grades/assessments/assessments.controller.spec.ts:264` — GradesAssessmentsController > %s — falsy tenant/sub is 403 Tenant context required and never reaches the service. Row: findAssessmentById.
- Base L269 `update — falsy tenant/sub` — FOLDED. The tenantRoutes row invokes the same handler with falsy identity and asserts ForbiddenException plus zero calls to every service mock.
  Surviving test: `backend/src/grades/assessments/assessments.controller.spec.ts:264` — GradesAssessmentsController > %s — falsy tenant/sub is 403 Tenant context required and never reaches the service. Row: updateAssessment.
- Base L281 `remove — falsy tenant/sub` — FOLDED. The tenantRoutes row invokes the same handler with falsy identity and asserts ForbiddenException plus zero calls to every service mock.
  Surviving test: `backend/src/grades/assessments/assessments.controller.spec.ts:264` — GradesAssessmentsController > %s — falsy tenant/sub is 403 Tenant context required and never reaches the service. Row: deleteAssessment.
- Base L291 `getStatistics — falsy tenant/sub` — FOLDED. The tenantRoutes row invokes the same handler with falsy identity and asserts ForbiddenException plus zero calls to every service mock.
  Surviving test: `backend/src/grades/assessments/assessments.controller.spec.ts:264` — GradesAssessmentsController > %s — falsy tenant/sub is 403 Tenant context required and never reaches the service. Row: getAssessmentStatistics.
- Base L301 `updateStatus — falsy tenant/sub` — FOLDED. The tenantRoutes row invokes the same handler with falsy identity and asserts ForbiddenException plus zero calls to every service mock.
  Surviving test: `backend/src/grades/assessments/assessments.controller.spec.ts:264` — GradesAssessmentsController > %s — falsy tenant/sub is 403 Tenant context required and never reaches the service. Row: updateAssessmentStatus.

## backend/src/parents/parents.service.spec.ts

Declarations: base 60; launch 54; current 56.

### Base declarations

- L79: ParentsService > should be defined [occurrence 0]
- L84: ParentsService > getParentChildren > should return mapped children for a parent [occurrence 0]
- L113: ParentsService > getParentChildren > should return empty array when parent has no children [occurrence 0]
- L121: ParentsService > getParentChildren > should handle missing enrollment data gracefully [occurrence 0]
- L139: ParentsService > getParentChildren > scopes the embedded students include to deleted_at:null (soft-delete) [occurrence 0]
- L148: ParentsService > getParentChildren > excludes a soft-deleted child in SQL before the guardian-link cap [occurrence 0]
- L180: ParentsService > getParentLinkedStudents > should return simplified student list for parent [occurrence 0]
- L198: ParentsService > getParentLinkedStudents > should default to empty strings when student names are null [occurrence 0]
- L210: ParentsService > getParentLinkedStudents > PII clamp: parent-reachable list projects name only, never banned columns [occurrence 0]
- L227: ParentsService > getParentChildrenActive > should return only children with active enrollment [occurrence 0]
- L250: ParentsService > getParentChildrenActive > should fallback to first_name + last_name when full_name is null [occurrence 0]
- L271: ParentsService > getParentChildrenActive > scopes the embedded students include to deleted_at:null (soft-delete) [occurrence 0]
- L289: ParentsService > getParentChildrenActive > INV-TRUTH-004 applies active enrollment before the guardian-link cap [occurrence 0]
- L330: ParentsService > getParentalConsents > should return parental consents for a parent [occurrence 0]
- L339: ParentsService > respondToConsent > should approve consent and set granted_at [occurrence 0]
- L367: ParentsService > respondToConsent > should deny consent and clear granted_at [occurrence 0]
- L388: ParentsService > respondToConsent > should throw NotFoundException when consent not found for tenant [occurrence 0]
- L400: ParentsService > getConsentRecords > should return consent records with student info [occurrence 0]
- L418: ParentsService > grantConsent > serializes and creates when no consent row exists [occurrence 0]
- L451: ParentsService > grantConsent > R78: updates ALL matching rows (revoke collapses a pre-existing duplicate) [occurrence 0]
- L479: ParentsService > grantConsent > performs one decision after the lock instead of a racy retry loop [occurrence 0]
- L507: ParentsService > grantConsent > sets granted_at to null when revoking consent [occurrence 0]
- L536: ParentsService > grantConsent > R16-01: rejects an unlinked/foreign student and never writes [occurrence 0]
- L572: ParentsService > getStudentClassInfo > should return null when no enrollment found [occurrence 0]
- L578: ParentsService > getStudentClassInfo > reads currently-enrolled rows via the transitional status set (legacy "active" included) [occurrence 0]
- L604: ParentsService > getStudentClassInfo > should return class info with class teacher and subject teachers [occurrence 0]
- L660: ParentsService > getStudentClassInfo > should handle missing class teacher [occurrence 0]
- L671: ParentsService > getStudentClassInfo > should handle timetable entries with no teacher_id [occurrence 0]
- L684: ParentsService > getStudentClassInfo > INV-TRUTH-004 qualifies active teachers before the timetable cap [occurrence 0]
- L728: ParentsService > getStudentClassInfo > INV-TRUTH-004 de-duplicates the complete timetable after a duplicate prefix [occurrence 0]
- L781: ParentsService > getNotificationPreferences > should return preferences when user belongs to tenant [occurrence 0]
- L798: ParentsService > getNotificationPreferences > should throw NotFoundException when user not in tenant [occurrence 0]
- L808: ParentsService > updateNotificationPreferences > should upsert notification preferences [occurrence 0]
- L838: ParentsService > updateNotificationPreferences > should throw NotFoundException when user not in tenant [occurrence 0]
- L850: ParentsService > getUserProfile > should return user profile scoped to tenant [occurrence 0]
- L869: ParentsService > getUserProfile > should return null when profile not found [occurrence 0]
- L879: ParentsService > getSchoolPrincipal > should return principal details [occurrence 0]
- L893: ParentsService > getSchoolPrincipal > should return null when no principal found [occurrence 0]
- L899: ParentsService > getSchoolPrincipal > should handle missing profile data gracefully [occurrence 0]
- L912: ParentsService > getParentLinkedStudents — branch edge cases [occurrence 0]
- L918: ParentsService > getParentChildrenActive — branch edge cases [occurrence 0]
- L924: ParentsService > respondToConsent — branch edge cases [occurrence 0]
- L930: ParentsService > grantConsent — branch edge cases [occurrence 0]
- L936: ParentsService > getStudentClassInfo — branch edge cases [occurrence 0]
- L942: ParentsService > getSchoolPrincipal — branch edge cases [occurrence 0]
- L950: ParentsService > parents service — null field ?? fallbacks > getLinkedStudents handles null first_name and last_name [occurrence 0]
- L960: ParentsService > parents service — null field ?? fallbacks > updateConsent handles granted=false (ternary arm) [occurrence 0]
- L970: ParentsService > parents service — null field ?? fallbacks > getStudentTimetable handles null staff profile and null subject name [occurrence 0]
- L989: ParentsService > parents service — null field ?? fallbacks > getStudentTeachers handles staff=null (if staff branch) [occurrence 0]
- L1002: ParentsService > parents service — null field ?? fallbacks > getPreferences handles null push_enabled [occurrence 0]
- L1015: ParentsService > branch coverage — fallback arms > getParentChildren uses first_name/last_name fallback when full_name is null (L81 ?? arms) [occurrence 0]
- L1033: ParentsService > branch coverage — fallback arms > grantConsent with granted=false hits ternary null arm (L141) [occurrence 0]
- L1061: ParentsService > branch coverage — fallback arms > getStudentClassInfo when staff has null profile fields (L179,L180 ?? arms) [occurrence 0]
- L1077: ParentsService > branch coverage — fallback arms > getStudentClassInfo when class_teacher staff not found (L176 if false) [occurrence 0]
- L1088: ParentsService > branch coverage — fallback arms > getStudentClassInfo subject teachers with null profiles (L220,L223,L224,L225) [occurrence 0]
- L1105: ParentsService > branch coverage — fallback arms > getStudentClassInfo subject teacher staff not found (L220 if false) [occurrence 0]
- L1118: ParentsService > branch coverage — fallback arms > updateNotificationPreferences uses ?? fallback when prefs are undefined (L302) [occurrence 0]
- L1132: ParentsService > null student name fallback > getLinkedStudents with null names (L81) [occurrence 0]
- L1146: ParentsService > getLinkedStudents — null first_name and last_name > should use empty strings when student names are null (L81) [occurrence 0]
- L1169: ParentsService > getParentChildrenActive: null names (L81 arm=1) > should use empty strings when student names are null [occurrence 0]

### Current declarations

- L82: ParentsService > getParentChildren > should return mapped children for a parent [occurrence 0]
- L111: ParentsService > getParentChildren > should return empty array when parent has no children [occurrence 0]
- L119: ParentsService > getParentChildren > should handle missing enrollment data gracefully [occurrence 0]
- L137: ParentsService > getParentChildren > scopes the embedded students include to deleted_at:null (soft-delete) [occurrence 0]
- L146: ParentsService > getParentChildren > excludes a soft-deleted child in SQL before the guardian-link cap [occurrence 0]
- L178: ParentsService > getParentLinkedStudents > should return simplified student list for parent [occurrence 0]
- L196: ParentsService > getParentLinkedStudents > should default to empty strings when student names are null [occurrence 0]
- L208: ParentsService > getParentLinkedStudents > PII clamp: parent-reachable list projects name only, never banned columns [occurrence 0]
- L225: ParentsService > getParentChildrenActive > should return only children with active enrollment [occurrence 0]
- L248: ParentsService > getParentChildrenActive > should fallback to first_name + last_name when full_name is null [occurrence 0]
- L269: ParentsService > getParentChildrenActive > scopes the embedded students include to deleted_at:null (soft-delete) [occurrence 0]
- L287: ParentsService > getParentChildrenActive > INV-TRUTH-004 applies active enrollment before the guardian-link cap [occurrence 0]
- L328: ParentsService > getParentalConsents > should return parental consents for a parent [occurrence 0]
- L337: ParentsService > respondToConsent > should approve consent and set granted_at [occurrence 0]
- L365: ParentsService > respondToConsent > should deny consent and clear granted_at [occurrence 0]
- L386: ParentsService > respondToConsent > should throw NotFoundException when consent not found for tenant [occurrence 0]
- L398: ParentsService > getConsentRecords > should return consent records with student info [occurrence 0]
- L416: ParentsService > grantConsent > serializes and creates when no consent row exists [occurrence 0]
- L449: ParentsService > grantConsent > R78: updates ALL matching rows (revoke collapses a pre-existing duplicate) [occurrence 0]
- L477: ParentsService > grantConsent > performs one decision after the lock instead of a racy retry loop [occurrence 0]
- L505: ParentsService > grantConsent > sets granted_at to null when revoking consent [occurrence 0]
- L534: ParentsService > grantConsent > R16-01: rejects an unlinked/foreign student and never writes [occurrence 0]
- L570: ParentsService > getStudentClassInfo > should return null when no enrollment found [occurrence 0]
- L576: ParentsService > getStudentClassInfo > reads currently-enrolled rows via the transitional status set (legacy "active" included) [occurrence 0]
- L602: ParentsService > getStudentClassInfo > should return class info with class teacher and subject teachers [occurrence 0]
- L658: ParentsService > getStudentClassInfo > should handle missing class teacher [occurrence 0]
- L669: ParentsService > getStudentClassInfo > should handle timetable entries with no teacher_id [occurrence 0]
- L682: ParentsService > getStudentClassInfo > INV-TRUTH-004 qualifies active teachers before the timetable cap [occurrence 0]
- L726: ParentsService > getStudentClassInfo > INV-TRUTH-004 de-duplicates the complete timetable after a duplicate prefix [occurrence 0]
- L779: ParentsService > getNotificationPreferences > should return preferences when user belongs to tenant [occurrence 0]
- L801: ParentsService > getNotificationPreferences > should throw NotFoundException when user not in tenant [occurrence 0]
- L811: ParentsService > updateNotificationPreferences > should create tenant-bound notification preferences [occurrence 0]
- L849: ParentsService > updateNotificationPreferences > should throw NotFoundException when user not in tenant [occurrence 0]
- L861: ParentsService > getUserProfile > should return user profile scoped to tenant [occurrence 0]
- L880: ParentsService > getUserProfile > should return null when profile not found [occurrence 0]
- L890: ParentsService > getSchoolPrincipal > should return principal details [occurrence 0]
- L904: ParentsService > getSchoolPrincipal > should return null when no principal found [occurrence 0]
- L910: ParentsService > getSchoolPrincipal > should handle missing profile data gracefully [occurrence 0]
- L923: ParentsService > getParentLinkedStudents — branch edge cases [occurrence 0]
- L944: ParentsService > getParentChildrenActive — branch edge cases [occurrence 0]
- L963: ParentsService > respondToConsent — branch edge cases [occurrence 0]
- L989: ParentsService > grantConsent — branch edge cases [occurrence 0]
- L1018: ParentsService > getStudentClassInfo — branch edge cases [occurrence 0]
- L1039: ParentsService > getSchoolPrincipal — branch edge cases [occurrence 0]
- L1059: ParentsService > parents service — null field ?? fallbacks > getStudentTimetable handles null staff profile and null subject name — current class-info projection [occurrence 0]
- L1084: ParentsService > parents service — null field ?? fallbacks > getPreferences handles null push_enabled — current notification-preferences API [occurrence 0]
- L1103: ParentsService > parents service — null field ?? fallbacks > getLinkedStudents handles null first_name and last_name [occurrence 0]
- L1114: ParentsService > branch coverage — fallback arms > getParentChildren uses first_name/last_name fallback when full_name is null (L81 ?? arms) [occurrence 0]
- L1132: ParentsService > branch coverage — fallback arms > grantConsent with granted=false hits ternary null arm (L141) [occurrence 0]
- L1160: ParentsService > branch coverage — fallback arms > getStudentClassInfo when staff has null profile fields (L179,L180 ?? arms) [occurrence 0]
- L1176: ParentsService > branch coverage — fallback arms > getStudentClassInfo when class_teacher staff not found (L176 if false) [occurrence 0]
- L1187: ParentsService > branch coverage — fallback arms > getStudentClassInfo subject teachers with null profiles (L220,L223,L224,L225) [occurrence 0]
- L1204: ParentsService > branch coverage — fallback arms > getStudentClassInfo subject teacher staff not found (L220 if false) [occurrence 0]
- L1217: ParentsService > branch coverage — fallback arms > updateNotificationPreferences uses ?? fallback when prefs are undefined (L302) [occurrence 0]
- L1246: ParentsService > getLinkedStudents — null first_name and last_name > should use empty strings when student names are null (L81) [occurrence 0]
- L1267: ParentsService > getParentChildrenActive: null names (L81 arm=1) > should use empty strings when student names are null [occurrence 0]

### Absent-at-launch dispositions

- Base L79 `should be defined` — DELETED WITH REASON. The surviving mapped-children test constructs the injected facade and asserts student identity, name and class instead of construction alone.
  Surviving test: `backend/src/parents/parents.service.spec.ts:82` — ParentsService > getParentChildren > should return mapped children for a parent.
- Base L808 `should upsert notification preferences` — RENAMED. The renamed test preserves the push_enabled=false facade call and returned value while asserting the tenant-bound create path that replaced unscoped upsert in 548abb47ac.
  Surviving test: `backend/src/parents/parents.service.spec.ts:811` — ParentsService > updateNotificationPreferences > should create tenant-bound notification preferences.
- Base L960 `updateConsent handles granted=false (ternary arm)` — DELETED WITH REASON. The old declaration called non-existent updateConsent and swallowed TypeError; the surviving grantConsent false test asserts the intended null granted_at and scoped write through the real facade.
  Surviving test: `backend/src/parents/parents.service.spec.ts:1132` — ParentsService > branch coverage — fallback arms > grantConsent with granted=false hits ternary null arm (L141).
- Base L970 `getStudentTimetable handles null staff profile and null subject name` — DELETED WITHOUT REASON; RESTORED. No surviving test supplied profiles:null together with a null subject name and asserted the projection, so the behaviour is restored through the real getStudentClassInfo facade instead of the old non-existent method.
  Surviving test: `backend/src/parents/parents.service.spec.ts:1059` — ParentsService > parents service — null field ?? fallbacks > getStudentTimetable handles null staff profile and null subject name — current class-info projection.
- Base L989 `getStudentTeachers handles staff=null (if staff branch)` — DELETED WITH REASON. The old declaration called non-existent getStudentTeachers with no teacher id and swallowed TypeError; the surviving class-info test supplies teacher_id:null and asserts an empty subject-teacher list through the real facade.
  Surviving test: `backend/src/parents/parents.service.spec.ts:669` — ParentsService > getStudentClassInfo > should handle timetable entries with no teacher_id.
- Base L1002 `getPreferences handles null push_enabled` — DELETED WITHOUT REASON; RESTORED. No surviving test asserted the null push_enabled fixture, so the behaviour is restored through the real getNotificationPreferences facade with exact returned-row and tenant/user lookup assertions.
  Surviving test: `backend/src/parents/parents.service.spec.ts:1084` — ParentsService > parents service — null field ?? fallbacks > getPreferences handles null push_enabled — current notification-preferences API.
- Base L1132 `getLinkedStudents with null names (L81)` — DELETED WITH REASON. The surviving linked-student test invokes the same facade with both names null and asserts both empty-string fallbacks instead of only checking a defined result.
  Surviving test: `backend/src/parents/parents.service.spec.ts:196` — ParentsService > getParentLinkedStudents > should default to empty strings when student names are null.

## backend/src/messages/messages.controller.spec.ts

Declarations: base 11; launch 6; current 11.

### Base declarations

- L48: RealTimeMessagesController > should be defined [occurrence 0]
- L53: RealTimeMessagesController > POST sendMessage > should send a message [occurrence 0]
- L61: RealTimeMessagesController > GET endpoints > should list messages [occurrence 0]
- L67: RealTimeMessagesController > GET endpoints > should list conversations [occurrence 0]
- L72: RealTimeMessagesController > GET endpoints > should get conversation by id [occurrence 0]
- L81: RealTimeMessagesController > PATCH markAsRead > should mark messages as read [occurrence 0]
- L99: RealTimeMessagesController > null tenant_id branch coverage > listMessages with null tenant_id [occurrence 0]
- L111: RealTimeMessagesController > null tenant_id branch coverage > listConversations with null tenant_id [occurrence 0]
- L118: RealTimeMessagesController > null tenant_id branch coverage > markAsRead with null tenant_id [occurrence 0]
- L132: RealTimeMessagesController > null tenant_id branch coverage > sendMessage with null tenant_id [occurrence 0]
- L139: RealTimeMessagesController > null tenant_id branch coverage > getConversation with null tenant_id [occurrence 0]

### Current declarations

- L53: RealTimeMessagesController > POST sendMessage > should send a message [occurrence 0]
- L61: RealTimeMessagesController > GET endpoints > should list messages [occurrence 0]
- L67: RealTimeMessagesController > GET endpoints > should list conversations [occurrence 0]
- L72: RealTimeMessagesController > GET endpoints > should get conversation by id [occurrence 0]
- L81: RealTimeMessagesController > PATCH markAsRead > should mark messages as read [occurrence 0]
- L112: RealTimeMessagesController > null tenant_id branch coverage > listMessages with null tenant_id [occurrence 0]
- L118: RealTimeMessagesController > null tenant_id branch coverage > listConversations with null tenant_id [occurrence 0]
- L124: RealTimeMessagesController > null tenant_id branch coverage > markAsRead with null tenant_id [occurrence 0]
- L134: RealTimeMessagesController > null tenant_id branch coverage > sendMessage with null tenant_id [occurrence 0]
- L140: RealTimeMessagesController > null tenant_id branch coverage > getConversation with null tenant_id [occurrence 0]
- L152: RealTimeMessagesController > a request without tenant_id > %s is refused with 403 and never reaches the service [occurrence 0]

### Absent-at-launch dispositions

- Base L48 `should be defined` — DELETED WITH REASON. The surviving send-message test constructs the injected controller and asserts the returned message, which subsumes an instance-defined check.
  Surviving test: `backend/src/messages/messages.controller.spec.ts:53` — RealTimeMessagesController > POST sendMessage > should send a message.
- Base L99 `listMessages with null tenant_id` — DELETED WITHOUT REASON; RESTORED. The replacement matrix supplied an absent tenant_id, not the original explicit null claim; this declaration is restored with an explicit-null fixture, typed ForbiddenException/message assertion and zero calls to every service mock.
  Surviving test: `backend/src/messages/messages.controller.spec.ts:112` — RealTimeMessagesController > null tenant_id branch coverage > listMessages with null tenant_id.
- Base L111 `listConversations with null tenant_id` — DELETED WITHOUT REASON; RESTORED. The replacement matrix supplied an absent tenant_id, not the original explicit null claim; this declaration is restored with an explicit-null fixture, typed ForbiddenException/message assertion and zero calls to every service mock.
  Surviving test: `backend/src/messages/messages.controller.spec.ts:118` — RealTimeMessagesController > null tenant_id branch coverage > listConversations with null tenant_id.
- Base L118 `markAsRead with null tenant_id` — DELETED WITHOUT REASON; RESTORED. The replacement matrix supplied an absent tenant_id, not the original explicit null claim; this declaration is restored with an explicit-null fixture, typed ForbiddenException/message assertion and zero calls to every service mock.
  Surviving test: `backend/src/messages/messages.controller.spec.ts:124` — RealTimeMessagesController > null tenant_id branch coverage > markAsRead with null tenant_id.
- Base L132 `sendMessage with null tenant_id` — DELETED WITHOUT REASON; RESTORED. The replacement matrix supplied an absent tenant_id, not the original explicit null claim; this declaration is restored with an explicit-null fixture, typed ForbiddenException/message assertion and zero calls to every service mock.
  Surviving test: `backend/src/messages/messages.controller.spec.ts:134` — RealTimeMessagesController > null tenant_id branch coverage > sendMessage with null tenant_id.
- Base L139 `getConversation with null tenant_id` — DELETED WITHOUT REASON; RESTORED. The replacement matrix supplied an absent tenant_id, not the original explicit null claim; this declaration is restored with an explicit-null fixture, typed ForbiddenException/message assertion and zero calls to every service mock.
  Surviving test: `backend/src/messages/messages.controller.spec.ts:140` — RealTimeMessagesController > null tenant_id branch coverage > getConversation with null tenant_id.

## backend/src/activities/activities.controller.spec.ts

Declarations: base 240; launch 235; current 235.

### Base declarations

- L203: ActivitiesController > should be defined [occurrence 0]
- L207: ActivitiesController > should have GET methods [occurrence 0]
- L214: ActivitiesController > should have POST methods [occurrence 0]
- L221: ActivitiesController > should have PATCH methods [occurrence 0]
- L228: ActivitiesController > should have DELETE methods [occurrence 0]
- L236: ActivitiesController > createActivity > should call service.createActivity with dto enriched with tenant_id [occurrence 0]
- L253: ActivitiesController > createActivity > should throw BadRequestException when tenant_id is empty [occurrence 0]
- L265: ActivitiesController > findAllActivities > should call service.findAllActivities with tenant, query, page, and limit from a single @Query() DTO [occurrence 0]
- L283: ActivitiesController > findActivity > should call service.findActivityById with id and tenant [occurrence 0]
- L296: ActivitiesController > updateActivity > should call service.updateActivity with id, tenant, and dto [occurrence 0]
- L317: ActivitiesController > deleteActivity > should call service.deleteActivity with id and tenant [occurrence 0]
- L332: ActivitiesController > enrollStudent > should call service.enrollStudent with dto enriched with activityId and tenantId [occurrence 0]
- L348: ActivitiesController > unenrollStudent > should call service.unenrollStudent with id and tenant [occurrence 0]
- L363: ActivitiesController > updateParticipation > should call service.updateParticipation with id, tenant, and dto [occurrence 0]
- L380: ActivitiesController > findParticipation > should call service.findParticipation with tenant and query [occurrence 0]
- L396: ActivitiesController > createSession > should call service.createSession with dto enriched with activity_id and tenant_id [occurrence 0]
- L410: ActivitiesController > createSession > should throw BadRequestException when tenant_id is empty [occurrence 0]
- L422: ActivitiesController > findSessions > should call service.findSessions with tenant and parsed query [occurrence 0]
- L439: ActivitiesController > updateSession > should call service.updateSession with id, tenant, and dto [occurrence 0]
- L454: ActivitiesController > cancelSession > should call service.cancelSession with id, tenant, and reason [occurrence 0]
- L471: ActivitiesController > recordSessionAttendance > should call service.recordSessionAttendance with id, tenant, and attendees [occurrence 0]
- L487: ActivitiesController > findHouses > should call service.findHouses with tenant [occurrence 0]
- L500: ActivitiesController > createHouse > should call service.createHouse with dto enriched with tenant_id [occurrence 0]
- L516: ActivitiesController > updateHouse > should call service.updateHouse with id, tenant, and dto [occurrence 0]
- L531: ActivitiesController > assignStudentToHouse > should call service.assignStudentToHouse with dto enriched with tenantId [occurrence 0]
- L551: ActivitiesController > awardHousePoints > should call service.awardHousePoints with enriched payload [occurrence 0]
- L572: ActivitiesController > awardHousePoints > should throw BadRequestException when tenant_id is empty [occurrence 0]
- L584: ActivitiesController > deductHousePoints > should call service.deductHousePoints with enriched payload [occurrence 0]
- L606: ActivitiesController > getLeaderboard > should call service.getHousePointsLeaderboard with tenant and optional academicYearId [occurrence 0]
- L617: ActivitiesController > getPointsHistory > should call service.getHousePointsHistory with houseId and tenant [occurrence 0]
- L632: ActivitiesController > getStudentActivities > should call service.getStudentActivities with studentId and tenant [occurrence 0]
- L646: ActivitiesController > getStudentActivities > is guarded by ParentChildGuard [occurrence 0]
- L659: ActivitiesController > getStats > should call service.getActivitiesStats with tenant [occurrence 0]
- L673: ActivitiesController > getSportsStats > should call service.getSportsStats with tenant [occurrence 0]
- L684: ActivitiesController > getSportsTeams > should call service.getSportsTeams with tenant [occurrence 0]
- L695: ActivitiesController > createSportsTeam > should call service.createSportsTeam with tenant and dto [occurrence 0]
- L710: ActivitiesController > getSportsEvents > should call service.getSportsEvents with tenant and parsed query [occurrence 0]
- L721: ActivitiesController > getSportsEvents > should default limit to 15 when not provided [occurrence 0]
- L733: ActivitiesController > createSportsEvent > should call service.createSportsEvent with tenant and dto [occurrence 0]
- L748: ActivitiesController > updateSportsEvent > should call service.updateSportsEvent with id, tenant, and dto [occurrence 0]
- L764: ActivitiesController > createSportsEvent > should delegate to service [occurrence 0]
- L780: ActivitiesController > session attendance > delegates the exact session attendance payload [occurrence 0]
- L797: ActivitiesController > activity budget > does not advertise a controller method that no routed surface owns [occurrence 0]
- L806: ActivitiesController > createHouse (no tenant) > should throw BadRequestException when tenant_id is empty (line 270) [occurrence 0]
- L817: ActivitiesController > deductHousePoints (no tenant) > should throw BadRequestException when tenant_id is empty (line 340) [occurrence 0]
- L847: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > findAllActivities with missing tenant_id and no pagination defaults [occurrence 0]
- L857: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > findAllActivities with explicit pagination [occurrence 0]
- L869: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > findActivity with missing tenant_id [occurrence 0]
- L879: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > updateActivity with missing tenant_id [occurrence 0]
- L890: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > deleteActivity with missing tenant_id [occurrence 0]
- L900: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > enrollStudent with missing tenant_id [occurrence 0]
- L915: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > unenrollStudent with missing tenant_id [occurrence 0]
- L925: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > updateParticipation with missing tenant_id [occurrence 0]
- L936: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > findParticipation with missing tenant_id [occurrence 0]
- L946: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > createSession with missing tenant_id should throw [occurrence 0]
- L956: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > findSessions with missing tenant_id and no dates [occurrence 0]
- L965: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > findSessions with dates and upcoming=true [occurrence 0]
- L983: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > updateSession with missing tenant_id [occurrence 0]
- L994: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > cancelSession with missing tenant_id [occurrence 0]
- L1009: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > recordSessionAttendance with missing tenant_id [occurrence 0]
- L1024: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > findHouses with missing tenant_id [occurrence 0]
- L1034: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > updateHouse with missing tenant_id [occurrence 0]
- L1044: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > assignStudentToHouse with missing tenant_id [occurrence 0]
- L1058: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > awardHousePoints with missing tenant_id should throw [occurrence 0]
- L1072: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > awardHousePoints with missing sub [occurrence 0]
- L1088: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > getLeaderboard with missing tenant_id [occurrence 0]
- L1097: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > getLeaderboard with academicYearId [occurrence 0]
- L1105: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > getPointsHistory with missing tenant_id [occurrence 0]
- L1115: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > getStudentActivities with missing tenant_id [occurrence 0]
- L1125: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > getStats with missing tenant_id [occurrence 0]
- L1135: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > getSportsStats with missing tenant_id [occurrence 0]
- L1145: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > getSportsTeams with missing tenant_id [occurrence 0]
- L1155: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > createSportsTeam with missing tenant_id [occurrence 0]
- L1165: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > getSportsEvents with missing tenant_id and no query params [occurrence 0]
- L1174: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > getSportsEvents with upcoming=true and limit=30 [occurrence 0]
- L1186: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > createSportsEvent with missing tenant_id [occurrence 0]
- L1196: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > updateSportsEvent with missing tenant_id [occurrence 0]
- L1210: ActivitiesController > both-branch coverage for ?? and ?: operators > findSessions with fromDate and toDate creates Date objects [occurrence 0]
- L1226: ActivitiesController > both-branch coverage for ?? and ?: operators > findSessions without fromDate and toDate passes undefined [occurrence 0]
- L1238: ActivitiesController > both-branch coverage for ?? and ?: operators > findSessions with only fromDate [occurrence 0]
- L1253: ActivitiesController > both-branch coverage for ?? and ?: operators > findSessions with only toDate [occurrence 0]
- L1269: ActivitiesController > both-branch coverage for ?? and ?: operators > findSessions with upcoming=true [occurrence 0]
- L1278: ActivitiesController > both-branch coverage for ?? and ?: operators > findSessions with upcoming=false [occurrence 0]
- L1287: ActivitiesController > both-branch coverage for ?? and ?: operators > findSessions without upcoming [occurrence 0]
- L1297: ActivitiesController > both-branch coverage for ?? and ?: operators > getSportsEvents with upcoming=false string [occurrence 0]
- L1305: ActivitiesController > both-branch coverage for ?? and ?: operators > getSportsEvents with limit=0 (falsy) [occurrence 0]
- L1321: ActivitiesController > both-branch coverage for ?? and ?: operators > getSportsEvents with limit=10 [occurrence 0]
- L1330: ActivitiesController > both-branch coverage for ?? and ?: operators > findAllActivities with page and limit present [occurrence 0]
- L1342: ActivitiesController > both-branch coverage for ?? and ?: operators > findAllActivities with page=undefined and limit=undefined uses defaults [occurrence 0]
- L1354: ActivitiesController > both-branch coverage for ?? and ?: operators > awardHousePoints with sub present [occurrence 0]
- L1374: ActivitiesController > both-branch coverage for ?? and ?: operators > deductHousePoints with sub present [occurrence 0]
- L1394: ActivitiesController > both-branch coverage for ?? and ?: operators > getLeaderboard with academicYearId [occurrence 0]
- L1401: ActivitiesController > both-branch coverage for ?? and ?: operators > getLeaderboard without academicYearId [occurrence 0]
- L1409: ActivitiesController > both-branch coverage for ?? and ?: operators > createActivity with tenant present succeeds [occurrence 0]
- L1416: ActivitiesController > both-branch coverage for ?? and ?: operators > findActivity with tenant present [occurrence 0]
- L1425: ActivitiesController > both-branch coverage for ?? and ?: operators > updateActivity with tenant present [occurrence 0]
- L1435: ActivitiesController > both-branch coverage for ?? and ?: operators > deleteActivity with tenant present [occurrence 0]
- L1444: ActivitiesController > both-branch coverage for ?? and ?: operators > enrollStudent with tenant present [occurrence 0]
- L1451: ActivitiesController > both-branch coverage for ?? and ?: operators > unenrollStudent with tenant present [occurrence 0]
- L1460: ActivitiesController > both-branch coverage for ?? and ?: operators > updateParticipation with tenant present [occurrence 0]
- L1470: ActivitiesController > both-branch coverage for ?? and ?: operators > findParticipation with tenant present [occurrence 0]
- L1479: ActivitiesController > both-branch coverage for ?? and ?: operators > createSession with tenant present [occurrence 0]
- L1487: ActivitiesController > both-branch coverage for ?? and ?: operators > updateSession with tenant present [occurrence 0]
- L1497: ActivitiesController > both-branch coverage for ?? and ?: operators > cancelSession with tenant present [occurrence 0]
- L1507: ActivitiesController > both-branch coverage for ?? and ?: operators > recordSessionAttendance with tenant present [occurrence 0]
- L1518: ActivitiesController > both-branch coverage for ?? and ?: operators > findHouses with tenant present [occurrence 0]
- L1527: ActivitiesController > both-branch coverage for ?? and ?: operators > createHouse with tenant present [occurrence 0]
- L1534: ActivitiesController > both-branch coverage for ?? and ?: operators > updateHouse with tenant present [occurrence 0]
- L1544: ActivitiesController > both-branch coverage for ?? and ?: operators > assignStudentToHouse with tenant present [occurrence 0]
- L1554: ActivitiesController > both-branch coverage for ?? and ?: operators > getPointsHistory with tenant present [occurrence 0]
- L1563: ActivitiesController > both-branch coverage for ?? and ?: operators > getStudentActivities with tenant present [occurrence 0]
- L1572: ActivitiesController > both-branch coverage for ?? and ?: operators > getStats with tenant present [occurrence 0]
- L1580: ActivitiesController > both-branch coverage for ?? and ?: operators > getSportsStats with tenant present [occurrence 0]
- L1587: ActivitiesController > both-branch coverage for ?? and ?: operators > getSportsTeams with tenant present [occurrence 0]
- L1594: ActivitiesController > both-branch coverage for ?? and ?: operators > createSportsTeam with tenant present [occurrence 0]
- L1602: ActivitiesController > both-branch coverage for ?? and ?: operators > createSportsEvent with tenant present [occurrence 0]
- L1610: ActivitiesController > both-branch coverage for ?? and ?: operators > updateSportsEvent with tenant present [occurrence 0]
- L1622: ActivitiesController > createActivity — user absent [occurrence 0]
- L1628: ActivitiesController > createActivity — falsy tenant/sub [occurrence 0]
- L1639: ActivitiesController > findAllActivities — user absent [occurrence 0]
- L1645: ActivitiesController > findAllActivities — falsy tenant/sub [occurrence 0]
- L1656: ActivitiesController > findActivity — user absent [occurrence 0]
- L1667: ActivitiesController > findActivity — falsy tenant/sub [occurrence 0]
- L1677: ActivitiesController > updateActivity — user absent [occurrence 0]
- L1689: ActivitiesController > updateActivity — falsy tenant/sub [occurrence 0]
- L1701: ActivitiesController > deleteActivity — user absent [occurrence 0]
- L1712: ActivitiesController > deleteActivity — falsy tenant/sub [occurrence 0]
- L1722: ActivitiesController > enrollStudent — user absent [occurrence 0]
- L1734: ActivitiesController > enrollStudent — falsy tenant/sub [occurrence 0]
- L1746: ActivitiesController > unenrollStudent — user absent [occurrence 0]
- L1757: ActivitiesController > unenrollStudent — falsy tenant/sub [occurrence 0]
- L1767: ActivitiesController > updateParticipation — user absent [occurrence 0]
- L1779: ActivitiesController > updateParticipation — falsy tenant/sub [occurrence 0]
- L1791: ActivitiesController > findParticipation — user absent [occurrence 0]
- L1797: ActivitiesController > findParticipation — falsy tenant/sub [occurrence 0]
- L1808: ActivitiesController > createSession — user absent [occurrence 0]
- L1820: ActivitiesController > createSession — falsy tenant/sub [occurrence 0]
- L1832: ActivitiesController > findSessions — user absent [occurrence 0]
- L1838: ActivitiesController > findSessions — falsy tenant/sub [occurrence 0]
- L1849: ActivitiesController > updateSession — user absent [occurrence 0]
- L1861: ActivitiesController > updateSession — falsy tenant/sub [occurrence 0]
- L1873: ActivitiesController > cancelSession — user absent [occurrence 0]
- L1885: ActivitiesController > cancelSession — falsy tenant/sub [occurrence 0]
- L1897: ActivitiesController > recordSessionAttendance — user absent [occurrence 0]
- L1909: ActivitiesController > recordSessionAttendance — falsy tenant/sub [occurrence 0]
- L1921: ActivitiesController > findHouses — user absent [occurrence 0]
- L1927: ActivitiesController > findHouses — falsy tenant/sub [occurrence 0]
- L1937: ActivitiesController > createHouse — user absent [occurrence 0]
- L1943: ActivitiesController > createHouse — falsy tenant/sub [occurrence 0]
- L1954: ActivitiesController > updateHouse — user absent [occurrence 0]
- L1966: ActivitiesController > updateHouse — falsy tenant/sub [occurrence 0]
- L1978: ActivitiesController > assignStudentToHouse — user absent [occurrence 0]
- L1986: ActivitiesController > assignStudentToHouse — falsy tenant/sub [occurrence 0]
- L1997: ActivitiesController > awardHousePoints — user absent [occurrence 0]
- L2009: ActivitiesController > awardHousePoints — falsy tenant/sub [occurrence 0]
- L2021: ActivitiesController > deductHousePoints — user absent [occurrence 0]
- L2033: ActivitiesController > deductHousePoints — falsy tenant/sub [occurrence 0]
- L2045: ActivitiesController > getLeaderboard — user absent [occurrence 0]
- L2053: ActivitiesController > getLeaderboard — falsy tenant/sub [occurrence 0]
- L2064: ActivitiesController > getPointsHistory — user absent [occurrence 0]
- L2075: ActivitiesController > getPointsHistory — falsy tenant/sub [occurrence 0]
- L2085: ActivitiesController > getStudentActivities — user absent [occurrence 0]
- L2096: ActivitiesController > getStudentActivities — falsy tenant/sub [occurrence 0]
- L2107: ActivitiesController > getStats — user absent [occurrence 0]
- L2113: ActivitiesController > getStats — falsy tenant/sub [occurrence 0]
- L2123: ActivitiesController > getSportsStats — user absent [occurrence 0]
- L2129: ActivitiesController > getSportsStats — falsy tenant/sub [occurrence 0]
- L2139: ActivitiesController > getSportsTeams — user absent [occurrence 0]
- L2145: ActivitiesController > getSportsTeams — falsy tenant/sub [occurrence 0]
- L2155: ActivitiesController > createSportsTeam — user absent [occurrence 0]
- L2161: ActivitiesController > createSportsTeam — falsy tenant/sub [occurrence 0]
- L2172: ActivitiesController > getSportsEvents — user absent [occurrence 0]
- L2178: ActivitiesController > getSportsEvents — falsy tenant/sub [occurrence 0]
- L2189: ActivitiesController > createSportsEvent — user absent [occurrence 0]
- L2195: ActivitiesController > createSportsEvent — falsy tenant/sub [occurrence 0]
- L2206: ActivitiesController > updateSportsEvent — user absent [occurrence 0]
- L2218: ActivitiesController > updateSportsEvent — falsy tenant/sub [occurrence 0]
- L2234: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > createActivity with no user [occurrence 0]
- L2239: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > createActivity with user but no tenant_id [occurrence 0]
- L2244: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > findAllActivities with no user [occurrence 0]
- L2249: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > findAllActivities with user but no tenant_id [occurrence 0]
- L2254: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > findActivity with no user [occurrence 0]
- L2259: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > findActivity with user but no tenant_id [occurrence 0]
- L2264: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > updateActivity with no user [occurrence 0]
- L2269: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > updateActivity with user but no tenant_id [occurrence 0]
- L2274: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > deleteActivity with no user [occurrence 0]
- L2279: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > deleteActivity with user but no tenant_id [occurrence 0]
- L2284: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > enrollStudent with no user [occurrence 0]
- L2289: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > enrollStudent with user but no tenant_id [occurrence 0]
- L2294: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > unenrollStudent with no user [occurrence 0]
- L2299: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > unenrollStudent with user but no tenant_id [occurrence 0]
- L2304: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > updateParticipation with no user [occurrence 0]
- L2309: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > updateParticipation with user but no tenant_id [occurrence 0]
- L2318: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > findParticipation with no user [occurrence 0]
- L2323: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > findParticipation with user but no tenant_id [occurrence 0]
- L2328: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > createSession with no user [occurrence 0]
- L2333: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > createSession with user but no tenant_id [occurrence 0]
- L2338: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > findSessions with no user [occurrence 0]
- L2343: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > findSessions with user but no tenant_id [occurrence 0]
- L2348: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > updateSession with no user [occurrence 0]
- L2353: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > updateSession with user but no tenant_id [occurrence 0]
- L2358: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > cancelSession with no user [occurrence 0]
- L2363: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > cancelSession with user but no tenant_id [occurrence 0]
- L2368: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > recordSessionAttendance with no user [occurrence 0]
- L2373: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > recordSessionAttendance with user but no tenant_id [occurrence 0]
- L2382: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > findHouses with no user [occurrence 0]
- L2387: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > findHouses with user but no tenant_id [occurrence 0]
- L2392: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > createHouse with no user [occurrence 0]
- L2397: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > createHouse with user but no tenant_id [occurrence 0]
- L2402: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > updateHouse with no user [occurrence 0]
- L2407: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > updateHouse with user but no tenant_id [occurrence 0]
- L2412: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > assignStudentToHouse with no user [occurrence 0]
- L2417: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > assignStudentToHouse with user but no tenant_id [occurrence 0]
- L2422: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > awardHousePoints with no user [occurrence 0]
- L2427: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > awardHousePoints with user but no tenant_id or sub [occurrence 0]
- L2436: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > deductHousePoints with no user [occurrence 0]
- L2441: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > deductHousePoints with user but no tenant_id or sub [occurrence 0]
- L2450: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > getLeaderboard with no user [occurrence 0]
- L2455: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > getLeaderboard with user but no tenant_id [occurrence 0]
- L2460: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > getPointsHistory with no user [occurrence 0]
- L2465: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > getPointsHistory with user but no tenant_id [occurrence 0]
- L2470: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > getStudentActivities with no user [occurrence 0]
- L2475: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > getStudentActivities with user but no tenant_id [occurrence 0]
- L2480: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > getStats with no user [occurrence 0]
- L2485: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > getStats with user but no tenant_id [occurrence 0]
- L2490: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > getSportsStats with no user [occurrence 0]
- L2495: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > getSportsStats with user but no tenant_id [occurrence 0]
- L2500: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > getSportsTeams with no user [occurrence 0]
- L2505: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > getSportsTeams with user but no tenant_id [occurrence 0]
- L2510: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > createSportsTeam with no user [occurrence 0]
- L2515: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > createSportsTeam with user but no tenant_id [occurrence 0]
- L2520: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > getSportsEvents with no user [occurrence 0]
- L2525: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > getSportsEvents with user but no tenant_id [occurrence 0]
- L2530: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > createSportsEvent with no user [occurrence 0]
- L2535: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > createSportsEvent with user but no tenant_id [occurrence 0]
- L2540: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > updateSportsEvent with no user [occurrence 0]
- L2545: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > updateSportsEvent with user but no tenant_id [occurrence 0]
- L2760: BPA-ACTIVITIES D4 > BP-ACTIVITY-ACHIEVEMENT-RECORD-AC-001: Achievement record: a recorded result creates no public recognition or inferred merit/conduct label [occurrence 0]
- L2815: BPA-ACTIVITIES D4 > BP-ACTIVITY-EVENT-SCHEDULE-AC-001: Event schedule: scheduling an event does not enroll learners, authorize transport, collect media consent or publish [occurrence 0]
- L2878: BPA-ACTIVITIES D4 > BP-ACTIVITY-PARTICIPATION-RECORD-AC-001: Participation record: missing consent/custody/eligibility refuses participation [occurrence 0]

### Current declarations

- L206: ActivitiesController > createActivity > should call service.createActivity with dto enriched with tenant_id [occurrence 0]
- L223: ActivitiesController > createActivity > should throw BadRequestException when tenant_id is empty [occurrence 0]
- L235: ActivitiesController > findAllActivities > should call service.findAllActivities with tenant, query, page, and limit from a single @Query() DTO [occurrence 0]
- L253: ActivitiesController > findActivity > should call service.findActivityById with id and tenant [occurrence 0]
- L266: ActivitiesController > updateActivity > should call service.updateActivity with id, tenant, and dto [occurrence 0]
- L287: ActivitiesController > deleteActivity > should call service.deleteActivity with id and tenant [occurrence 0]
- L302: ActivitiesController > enrollStudent > should call service.enrollStudent with dto enriched with activityId and tenantId [occurrence 0]
- L318: ActivitiesController > unenrollStudent > should call service.unenrollStudent with id and tenant [occurrence 0]
- L333: ActivitiesController > updateParticipation > should call service.updateParticipation with id, tenant, and dto [occurrence 0]
- L350: ActivitiesController > findParticipation > should call service.findParticipation with tenant and query [occurrence 0]
- L366: ActivitiesController > createSession > should call service.createSession with dto enriched with activity_id and tenant_id [occurrence 0]
- L380: ActivitiesController > createSession > should throw BadRequestException when tenant_id is empty [occurrence 0]
- L392: ActivitiesController > findSessions > should call service.findSessions with tenant and parsed query [occurrence 0]
- L409: ActivitiesController > updateSession > should call service.updateSession with id, tenant, and dto [occurrence 0]
- L424: ActivitiesController > cancelSession > should call service.cancelSession with id, tenant, and reason [occurrence 0]
- L441: ActivitiesController > recordSessionAttendance > should call service.recordSessionAttendance with id, tenant, and attendees [occurrence 0]
- L457: ActivitiesController > findHouses > should call service.findHouses with tenant [occurrence 0]
- L470: ActivitiesController > createHouse > should call service.createHouse with dto enriched with tenant_id [occurrence 0]
- L486: ActivitiesController > updateHouse > should call service.updateHouse with id, tenant, and dto [occurrence 0]
- L501: ActivitiesController > assignStudentToHouse > should call service.assignStudentToHouse with dto enriched with tenantId [occurrence 0]
- L521: ActivitiesController > awardHousePoints > should call service.awardHousePoints with enriched payload [occurrence 0]
- L542: ActivitiesController > awardHousePoints > should throw BadRequestException when tenant_id is empty [occurrence 0]
- L554: ActivitiesController > deductHousePoints > should call service.deductHousePoints with enriched payload [occurrence 0]
- L576: ActivitiesController > getLeaderboard > should call service.getHousePointsLeaderboard with tenant and optional academicYearId [occurrence 0]
- L587: ActivitiesController > getPointsHistory > should call service.getHousePointsHistory with houseId and tenant [occurrence 0]
- L602: ActivitiesController > getStudentActivities > should call service.getStudentActivities with studentId and tenant [occurrence 0]
- L616: ActivitiesController > getStudentActivities > is guarded by ParentChildGuard [occurrence 0]
- L629: ActivitiesController > getStats > should call service.getActivitiesStats with tenant [occurrence 0]
- L643: ActivitiesController > getSportsStats > should call service.getSportsStats with tenant [occurrence 0]
- L654: ActivitiesController > getSportsTeams > should call service.getSportsTeams with tenant [occurrence 0]
- L665: ActivitiesController > createSportsTeam > should call service.createSportsTeam with tenant and dto [occurrence 0]
- L680: ActivitiesController > getSportsEvents > should call service.getSportsEvents with tenant and parsed query [occurrence 0]
- L691: ActivitiesController > getSportsEvents > should default limit to 15 when not provided [occurrence 0]
- L703: ActivitiesController > createSportsEvent > should call service.createSportsEvent with tenant and dto [occurrence 0]
- L718: ActivitiesController > updateSportsEvent > should call service.updateSportsEvent with id, tenant, and dto [occurrence 0]
- L734: ActivitiesController > createSportsEvent > should delegate to service [occurrence 0]
- L750: ActivitiesController > session attendance > delegates the exact session attendance payload [occurrence 0]
- L767: ActivitiesController > activity budget > does not advertise a controller method that no routed surface owns [occurrence 0]
- L776: ActivitiesController > createHouse (no tenant) > should throw BadRequestException when tenant_id is empty (line 270) [occurrence 0]
- L787: ActivitiesController > deductHousePoints (no tenant) > should throw BadRequestException when tenant_id is empty (line 340) [occurrence 0]
- L817: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > findAllActivities with missing tenant_id and no pagination defaults [occurrence 0]
- L827: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > findAllActivities with explicit pagination [occurrence 0]
- L839: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > findActivity with missing tenant_id [occurrence 0]
- L849: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > updateActivity with missing tenant_id [occurrence 0]
- L860: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > deleteActivity with missing tenant_id [occurrence 0]
- L870: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > enrollStudent with missing tenant_id [occurrence 0]
- L885: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > unenrollStudent with missing tenant_id [occurrence 0]
- L895: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > updateParticipation with missing tenant_id [occurrence 0]
- L906: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > findParticipation with missing tenant_id [occurrence 0]
- L916: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > createSession with missing tenant_id should throw [occurrence 0]
- L926: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > findSessions with missing tenant_id and no dates [occurrence 0]
- L935: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > findSessions with dates and upcoming=true [occurrence 0]
- L953: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > updateSession with missing tenant_id [occurrence 0]
- L964: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > cancelSession with missing tenant_id [occurrence 0]
- L979: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > recordSessionAttendance with missing tenant_id [occurrence 0]
- L994: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > findHouses with missing tenant_id [occurrence 0]
- L1004: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > updateHouse with missing tenant_id [occurrence 0]
- L1014: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > assignStudentToHouse with missing tenant_id [occurrence 0]
- L1028: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > awardHousePoints with missing tenant_id should throw [occurrence 0]
- L1042: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > awardHousePoints with missing sub [occurrence 0]
- L1058: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > getLeaderboard with missing tenant_id [occurrence 0]
- L1067: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > getLeaderboard with academicYearId [occurrence 0]
- L1075: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > getPointsHistory with missing tenant_id [occurrence 0]
- L1085: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > getStudentActivities with missing tenant_id [occurrence 0]
- L1095: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > getStats with missing tenant_id [occurrence 0]
- L1105: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > getSportsStats with missing tenant_id [occurrence 0]
- L1115: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > getSportsTeams with missing tenant_id [occurrence 0]
- L1125: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > createSportsTeam with missing tenant_id [occurrence 0]
- L1135: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > getSportsEvents with missing tenant_id and no query params [occurrence 0]
- L1144: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > getSportsEvents with upcoming=true and limit=30 [occurrence 0]
- L1156: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > createSportsEvent with missing tenant_id [occurrence 0]
- L1166: ActivitiesController > branch coverage — missing tenant_id / sub triggers ?? falsy path > updateSportsEvent with missing tenant_id [occurrence 0]
- L1180: ActivitiesController > both-branch coverage for ?? and ?: operators > findSessions with fromDate and toDate creates Date objects [occurrence 0]
- L1196: ActivitiesController > both-branch coverage for ?? and ?: operators > findSessions without fromDate and toDate passes undefined [occurrence 0]
- L1208: ActivitiesController > both-branch coverage for ?? and ?: operators > findSessions with only fromDate [occurrence 0]
- L1223: ActivitiesController > both-branch coverage for ?? and ?: operators > findSessions with only toDate [occurrence 0]
- L1239: ActivitiesController > both-branch coverage for ?? and ?: operators > findSessions with upcoming=true [occurrence 0]
- L1248: ActivitiesController > both-branch coverage for ?? and ?: operators > findSessions with upcoming=false [occurrence 0]
- L1257: ActivitiesController > both-branch coverage for ?? and ?: operators > findSessions without upcoming [occurrence 0]
- L1267: ActivitiesController > both-branch coverage for ?? and ?: operators > getSportsEvents with upcoming=false string [occurrence 0]
- L1275: ActivitiesController > both-branch coverage for ?? and ?: operators > getSportsEvents with limit=0 (falsy) [occurrence 0]
- L1291: ActivitiesController > both-branch coverage for ?? and ?: operators > getSportsEvents with limit=10 [occurrence 0]
- L1300: ActivitiesController > both-branch coverage for ?? and ?: operators > findAllActivities with page and limit present [occurrence 0]
- L1312: ActivitiesController > both-branch coverage for ?? and ?: operators > findAllActivities with page=undefined and limit=undefined uses defaults [occurrence 0]
- L1324: ActivitiesController > both-branch coverage for ?? and ?: operators > awardHousePoints with sub present [occurrence 0]
- L1344: ActivitiesController > both-branch coverage for ?? and ?: operators > deductHousePoints with sub present [occurrence 0]
- L1364: ActivitiesController > both-branch coverage for ?? and ?: operators > getLeaderboard with academicYearId [occurrence 0]
- L1371: ActivitiesController > both-branch coverage for ?? and ?: operators > getLeaderboard without academicYearId [occurrence 0]
- L1379: ActivitiesController > both-branch coverage for ?? and ?: operators > createActivity with tenant present succeeds [occurrence 0]
- L1386: ActivitiesController > both-branch coverage for ?? and ?: operators > findActivity with tenant present [occurrence 0]
- L1395: ActivitiesController > both-branch coverage for ?? and ?: operators > updateActivity with tenant present [occurrence 0]
- L1405: ActivitiesController > both-branch coverage for ?? and ?: operators > deleteActivity with tenant present [occurrence 0]
- L1414: ActivitiesController > both-branch coverage for ?? and ?: operators > enrollStudent with tenant present [occurrence 0]
- L1421: ActivitiesController > both-branch coverage for ?? and ?: operators > unenrollStudent with tenant present [occurrence 0]
- L1430: ActivitiesController > both-branch coverage for ?? and ?: operators > updateParticipation with tenant present [occurrence 0]
- L1440: ActivitiesController > both-branch coverage for ?? and ?: operators > findParticipation with tenant present [occurrence 0]
- L1449: ActivitiesController > both-branch coverage for ?? and ?: operators > createSession with tenant present [occurrence 0]
- L1457: ActivitiesController > both-branch coverage for ?? and ?: operators > updateSession with tenant present [occurrence 0]
- L1467: ActivitiesController > both-branch coverage for ?? and ?: operators > cancelSession with tenant present [occurrence 0]
- L1477: ActivitiesController > both-branch coverage for ?? and ?: operators > recordSessionAttendance with tenant present [occurrence 0]
- L1488: ActivitiesController > both-branch coverage for ?? and ?: operators > findHouses with tenant present [occurrence 0]
- L1497: ActivitiesController > both-branch coverage for ?? and ?: operators > createHouse with tenant present [occurrence 0]
- L1504: ActivitiesController > both-branch coverage for ?? and ?: operators > updateHouse with tenant present [occurrence 0]
- L1514: ActivitiesController > both-branch coverage for ?? and ?: operators > assignStudentToHouse with tenant present [occurrence 0]
- L1524: ActivitiesController > both-branch coverage for ?? and ?: operators > getPointsHistory with tenant present [occurrence 0]
- L1533: ActivitiesController > both-branch coverage for ?? and ?: operators > getStudentActivities with tenant present [occurrence 0]
- L1542: ActivitiesController > both-branch coverage for ?? and ?: operators > getStats with tenant present [occurrence 0]
- L1550: ActivitiesController > both-branch coverage for ?? and ?: operators > getSportsStats with tenant present [occurrence 0]
- L1557: ActivitiesController > both-branch coverage for ?? and ?: operators > getSportsTeams with tenant present [occurrence 0]
- L1564: ActivitiesController > both-branch coverage for ?? and ?: operators > createSportsTeam with tenant present [occurrence 0]
- L1572: ActivitiesController > both-branch coverage for ?? and ?: operators > createSportsEvent with tenant present [occurrence 0]
- L1580: ActivitiesController > both-branch coverage for ?? and ?: operators > updateSportsEvent with tenant present [occurrence 0]
- L1607: ActivitiesController > createActivity — user absent [occurrence 0]
- L1613: ActivitiesController > createActivity — falsy tenant/sub [occurrence 0]
- L1622: ActivitiesController > findAllActivities — user absent [occurrence 0]
- L1628: ActivitiesController > findAllActivities — falsy tenant/sub [occurrence 0]
- L1637: ActivitiesController > findActivity — user absent [occurrence 0]
- L1646: ActivitiesController > findActivity — falsy tenant/sub [occurrence 0]
- L1654: ActivitiesController > updateActivity — user absent [occurrence 0]
- L1664: ActivitiesController > updateActivity — falsy tenant/sub [occurrence 0]
- L1674: ActivitiesController > deleteActivity — user absent [occurrence 0]
- L1683: ActivitiesController > deleteActivity — falsy tenant/sub [occurrence 0]
- L1691: ActivitiesController > enrollStudent — user absent [occurrence 0]
- L1701: ActivitiesController > enrollStudent — falsy tenant/sub [occurrence 0]
- L1711: ActivitiesController > unenrollStudent — user absent [occurrence 0]
- L1720: ActivitiesController > unenrollStudent — falsy tenant/sub [occurrence 0]
- L1728: ActivitiesController > updateParticipation — user absent [occurrence 0]
- L1738: ActivitiesController > updateParticipation — falsy tenant/sub [occurrence 0]
- L1748: ActivitiesController > findParticipation — user absent [occurrence 0]
- L1754: ActivitiesController > findParticipation — falsy tenant/sub [occurrence 0]
- L1763: ActivitiesController > createSession — user absent [occurrence 0]
- L1773: ActivitiesController > createSession — falsy tenant/sub [occurrence 0]
- L1783: ActivitiesController > findSessions — user absent [occurrence 0]
- L1789: ActivitiesController > findSessions — falsy tenant/sub [occurrence 0]
- L1798: ActivitiesController > updateSession — user absent [occurrence 0]
- L1808: ActivitiesController > updateSession — falsy tenant/sub [occurrence 0]
- L1818: ActivitiesController > cancelSession — user absent [occurrence 0]
- L1828: ActivitiesController > cancelSession — falsy tenant/sub [occurrence 0]
- L1838: ActivitiesController > recordSessionAttendance — user absent [occurrence 0]
- L1848: ActivitiesController > recordSessionAttendance — falsy tenant/sub [occurrence 0]
- L1858: ActivitiesController > findHouses — user absent [occurrence 0]
- L1864: ActivitiesController > findHouses — falsy tenant/sub [occurrence 0]
- L1872: ActivitiesController > createHouse — user absent [occurrence 0]
- L1878: ActivitiesController > createHouse — falsy tenant/sub [occurrence 0]
- L1887: ActivitiesController > updateHouse — user absent [occurrence 0]
- L1897: ActivitiesController > updateHouse — falsy tenant/sub [occurrence 0]
- L1907: ActivitiesController > assignStudentToHouse — user absent [occurrence 0]
- L1913: ActivitiesController > assignStudentToHouse — falsy tenant/sub [occurrence 0]
- L1922: ActivitiesController > awardHousePoints — user absent [occurrence 0]
- L1932: ActivitiesController > awardHousePoints — falsy tenant/sub [occurrence 0]
- L1942: ActivitiesController > deductHousePoints — user absent [occurrence 0]
- L1952: ActivitiesController > deductHousePoints — falsy tenant/sub [occurrence 0]
- L1962: ActivitiesController > getLeaderboard — user absent [occurrence 0]
- L1968: ActivitiesController > getLeaderboard — falsy tenant/sub [occurrence 0]
- L1977: ActivitiesController > getPointsHistory — user absent [occurrence 0]
- L1986: ActivitiesController > getPointsHistory — falsy tenant/sub [occurrence 0]
- L1994: ActivitiesController > getStudentActivities — user absent [occurrence 0]
- L2003: ActivitiesController > getStudentActivities — falsy tenant/sub [occurrence 0]
- L2011: ActivitiesController > getStats — user absent [occurrence 0]
- L2015: ActivitiesController > getStats — falsy tenant/sub [occurrence 0]
- L2023: ActivitiesController > getSportsStats — user absent [occurrence 0]
- L2029: ActivitiesController > getSportsStats — falsy tenant/sub [occurrence 0]
- L2037: ActivitiesController > getSportsTeams — user absent [occurrence 0]
- L2043: ActivitiesController > getSportsTeams — falsy tenant/sub [occurrence 0]
- L2051: ActivitiesController > createSportsTeam — user absent [occurrence 0]
- L2057: ActivitiesController > createSportsTeam — falsy tenant/sub [occurrence 0]
- L2066: ActivitiesController > getSportsEvents — user absent [occurrence 0]
- L2072: ActivitiesController > getSportsEvents — falsy tenant/sub [occurrence 0]
- L2081: ActivitiesController > createSportsEvent — user absent [occurrence 0]
- L2087: ActivitiesController > createSportsEvent — falsy tenant/sub [occurrence 0]
- L2096: ActivitiesController > updateSportsEvent — user absent [occurrence 0]
- L2106: ActivitiesController > updateSportsEvent — falsy tenant/sub [occurrence 0]
- L2120: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > createActivity with no user [occurrence 0]
- L2125: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > createActivity with user but no tenant_id [occurrence 0]
- L2130: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > findAllActivities with no user [occurrence 0]
- L2135: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > findAllActivities with user but no tenant_id [occurrence 0]
- L2140: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > findActivity with no user [occurrence 0]
- L2145: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > findActivity with user but no tenant_id [occurrence 0]
- L2150: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > updateActivity with no user [occurrence 0]
- L2155: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > updateActivity with user but no tenant_id [occurrence 0]
- L2160: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > deleteActivity with no user [occurrence 0]
- L2165: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > deleteActivity with user but no tenant_id [occurrence 0]
- L2170: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > enrollStudent with no user [occurrence 0]
- L2175: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > enrollStudent with user but no tenant_id [occurrence 0]
- L2180: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > unenrollStudent with no user [occurrence 0]
- L2185: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > unenrollStudent with user but no tenant_id [occurrence 0]
- L2190: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > updateParticipation with no user [occurrence 0]
- L2195: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > updateParticipation with user but no tenant_id [occurrence 0]
- L2200: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > findParticipation with no user [occurrence 0]
- L2205: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > findParticipation with user but no tenant_id [occurrence 0]
- L2210: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > createSession with no user [occurrence 0]
- L2215: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > createSession with user but no tenant_id [occurrence 0]
- L2220: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > findSessions with no user [occurrence 0]
- L2225: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > findSessions with user but no tenant_id [occurrence 0]
- L2230: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > updateSession with no user [occurrence 0]
- L2235: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > updateSession with user but no tenant_id [occurrence 0]
- L2240: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > cancelSession with no user [occurrence 0]
- L2245: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > cancelSession with user but no tenant_id [occurrence 0]
- L2250: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > recordSessionAttendance with no user [occurrence 0]
- L2255: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > recordSessionAttendance with user but no tenant_id [occurrence 0]
- L2264: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > findHouses with no user [occurrence 0]
- L2269: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > findHouses with user but no tenant_id [occurrence 0]
- L2274: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > createHouse with no user [occurrence 0]
- L2279: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > createHouse with user but no tenant_id [occurrence 0]
- L2284: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > updateHouse with no user [occurrence 0]
- L2289: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > updateHouse with user but no tenant_id [occurrence 0]
- L2294: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > assignStudentToHouse with no user [occurrence 0]
- L2299: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > assignStudentToHouse with user but no tenant_id [occurrence 0]
- L2304: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > awardHousePoints with no user [occurrence 0]
- L2309: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > awardHousePoints with user but no tenant_id or sub [occurrence 0]
- L2314: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > deductHousePoints with no user [occurrence 0]
- L2319: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > deductHousePoints with user but no tenant_id or sub [occurrence 0]
- L2324: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > getLeaderboard with no user [occurrence 0]
- L2329: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > getLeaderboard with user but no tenant_id [occurrence 0]
- L2334: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > getPointsHistory with no user [occurrence 0]
- L2339: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > getPointsHistory with user but no tenant_id [occurrence 0]
- L2344: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > getStudentActivities with no user [occurrence 0]
- L2349: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > getStudentActivities with user but no tenant_id [occurrence 0]
- L2354: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > getStats with no user [occurrence 0]
- L2359: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > getStats with user but no tenant_id [occurrence 0]
- L2364: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > getSportsStats with no user [occurrence 0]
- L2369: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > getSportsStats with user but no tenant_id [occurrence 0]
- L2374: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > getSportsTeams with no user [occurrence 0]
- L2379: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > getSportsTeams with user but no tenant_id [occurrence 0]
- L2384: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > createSportsTeam with no user [occurrence 0]
- L2389: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > createSportsTeam with user but no tenant_id [occurrence 0]
- L2394: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > getSportsEvents with no user [occurrence 0]
- L2399: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > getSportsEvents with user but no tenant_id [occurrence 0]
- L2404: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > createSportsEvent with no user [occurrence 0]
- L2409: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > createSportsEvent with user but no tenant_id [occurrence 0]
- L2414: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > updateSportsEvent with no user [occurrence 0]
- L2419: ActivitiesController > null-user branch coverage — ?. and ?? falsy arms > updateSportsEvent with user but no tenant_id [occurrence 0]
- L2630: BPA-ACTIVITIES D4 > BP-ACTIVITY-ACHIEVEMENT-RECORD-AC-001: Achievement record: a recorded result creates no public recognition or inferred merit/conduct label [occurrence 0]
- L2685: BPA-ACTIVITIES D4 > BP-ACTIVITY-EVENT-SCHEDULE-AC-001: Event schedule: scheduling an event does not enroll learners, authorize transport, collect media consent or publish [occurrence 0]
- L2748: BPA-ACTIVITIES D4 > BP-ACTIVITY-PARTICIPATION-RECORD-AC-001: Participation record: missing consent/custody/eligibility refuses participation [occurrence 0]

### Absent-at-launch dispositions

- Base L203 `should be defined` — DELETED WITH REASON. The removed declaration only checked instance/method presence (not HTTP routing metadata), while the named surviving tests actually invoke every listed handler and assert delegation plus returned results.
  Surviving test: `backend/src/activities/activities.controller.spec.ts:206` — ActivitiesController > createActivity > should call service.createActivity with dto enriched with tenant_id.
- Base L207 `should have GET methods` — DELETED WITH REASON. The removed declaration only checked instance/method presence (not HTTP routing metadata), while the named surviving tests actually invoke every listed handler and assert delegation plus returned results.
  Surviving test: `backend/src/activities/activities.controller.spec.ts:235` — ActivitiesController > findAllActivities > should call service.findAllActivities with tenant, query, page, and limit from a single @Query() DTO.
  Surviving test: `backend/src/activities/activities.controller.spec.ts:253` — ActivitiesController > findActivity > should call service.findActivityById with id and tenant.
  Surviving test: `backend/src/activities/activities.controller.spec.ts:629` — ActivitiesController > getStats > should call service.getActivitiesStats with tenant.
  Surviving test: `backend/src/activities/activities.controller.spec.ts:576` — ActivitiesController > getLeaderboard > should call service.getHousePointsLeaderboard with tenant and optional academicYearId.
- Base L214 `should have POST methods` — DELETED WITH REASON. The removed declaration only checked instance/method presence (not HTTP routing metadata), while the named surviving tests actually invoke every listed handler and assert delegation plus returned results.
  Surviving test: `backend/src/activities/activities.controller.spec.ts:206` — ActivitiesController > createActivity > should call service.createActivity with dto enriched with tenant_id.
  Surviving test: `backend/src/activities/activities.controller.spec.ts:302` — ActivitiesController > enrollStudent > should call service.enrollStudent with dto enriched with activityId and tenantId.
  Surviving test: `backend/src/activities/activities.controller.spec.ts:366` — ActivitiesController > createSession > should call service.createSession with dto enriched with activity_id and tenant_id.
  Surviving test: `backend/src/activities/activities.controller.spec.ts:470` — ActivitiesController > createHouse > should call service.createHouse with dto enriched with tenant_id.
- Base L221 `should have PATCH methods` — DELETED WITH REASON. The removed declaration only checked instance/method presence (not HTTP routing metadata), while the named surviving tests actually invoke every listed handler and assert delegation plus returned results.
  Surviving test: `backend/src/activities/activities.controller.spec.ts:266` — ActivitiesController > updateActivity > should call service.updateActivity with id, tenant, and dto.
  Surviving test: `backend/src/activities/activities.controller.spec.ts:333` — ActivitiesController > updateParticipation > should call service.updateParticipation with id, tenant, and dto.
  Surviving test: `backend/src/activities/activities.controller.spec.ts:409` — ActivitiesController > updateSession > should call service.updateSession with id, tenant, and dto.
  Surviving test: `backend/src/activities/activities.controller.spec.ts:486` — ActivitiesController > updateHouse > should call service.updateHouse with id, tenant, and dto.
- Base L228 `should have DELETE methods` — DELETED WITH REASON. The removed declaration only checked instance/method presence (not HTTP routing metadata), while the named surviving tests actually invoke every listed handler and assert delegation plus returned results.
  Surviving test: `backend/src/activities/activities.controller.spec.ts:287` — ActivitiesController > deleteActivity > should call service.deleteActivity with id and tenant.
  Surviving test: `backend/src/activities/activities.controller.spec.ts:318` — ActivitiesController > unenrollStudent > should call service.unenrollStudent with id and tenant.

## backend/src/supabase/supabase.service.spec.ts

Declarations: base 10; launch 5; current 6.

### Base declarations

- L25: SupabaseService > should be defined [occurrence 0]
- L29: SupabaseService > should initialize client on module init [occurrence 0]
- L35: SupabaseService > should use SUPABASE_URL when available [occurrence 0]
- L45: SupabaseService > should NOT warn when service role key is configured (line 27 falsy arm) [occurrence 0]
- L54: SupabaseService > should warn when service role key missing [occurrence 0]
- L63: SupabaseService > onModuleInit — branch edge cases [occurrence 0]
- L71: SupabaseService > branch coverage — fallback arms > init without SUPABASE_SERVICE_ROLE_KEY (L27 if arm1) [occurrence 0]
- L83: SupabaseService > SupabaseService branch: no supabase key > should handle missing supabase key [occurrence 0]
- L95: SupabaseService > onModuleInit — empty supabase key > should warn when all key sources return empty [occurrence 0]
- L106: SupabaseService > constructor — missing service role key > should warn when no Supabase key is configured [occurrence 0]

### Current declarations

- L35: SupabaseService > builds one non-persisting client from SUPABASE_URL and the service role key, and serves it [occurrence 0]
- L59: SupabaseService > falls back to VITE_SUPABASE_URL and the anon key when the primary keys are absent [occurrence 0]
- L75: SupabaseService > uses SUPABASE_INTERNAL_URL for server REST calls when set [occurrence 0]
- L91: SupabaseService > refuses a non-http SUPABASE_INTERNAL_URL before building a client [occurrence 0]
- L102: SupabaseService > warns and builds a keyless local client when no key and no URL are configured [occurrence 0]
- L120: SupabaseService > should NOT warn when service role key is configured (line 27 falsy arm) [occurrence 0]

### Absent-at-launch dispositions

- Base L25 `should be defined` — DELETED WITH REASON. The surviving client-construction test initializes a real service instance and asserts exact factory arguments and client identity instead of merely checking the instance exists.
  Surviving test: `backend/src/supabase/supabase.service.spec.ts:35` — SupabaseService > builds one non-persisting client from SUPABASE_URL and the service role key, and serves it.
- Base L29 `should initialize client on module init` — FOLDED. The keyless initialization test makes the same no-config onModuleInit call and now asserts exact local URL/empty key/options, the exact warning and served client identity.
  Surviving test: `backend/src/supabase/supabase.service.spec.ts:102` — SupabaseService > warns and builds a keyless local client when no key and no URL are configured.
- Base L35 `should use SUPABASE_URL when available` — RENAMED. The replacement title describes the same primary-URL initialization, now checking the exact selected URL/key/options and getClient identity.
  Surviving test: `backend/src/supabase/supabase.service.spec.ts:35` — SupabaseService > builds one non-persisting client from SUPABASE_URL and the service role key, and serves it.
- Base L45 `should NOT warn when service role key is configured (line 27 falsy arm)` — DELETED WITHOUT REASON; RESTORED. The surviving primary-key test also supplied a primary URL, leaving the old service-role-key-only/default-local-URL combination unasserted; the original declaration is restored with exact factory arguments and no-warning assertions.
  Surviving test: `backend/src/supabase/supabase.service.spec.ts:120` — SupabaseService > should NOT warn when service role key is configured (line 27 falsy arm).
- Base L54 `should warn when service role key missing` — FOLDED. The keyless initialization test makes the same no-config onModuleInit call and now asserts exact local URL/empty key/options, the exact warning and served client identity.
  Surviving test: `backend/src/supabase/supabase.service.spec.ts:102` — SupabaseService > warns and builds a keyless local client when no key and no URL are configured.
- Base L63 `onModuleInit — branch edge cases` — FOLDED. The keyless initialization test makes the same no-config onModuleInit call and now asserts exact local URL/empty key/options, the exact warning and served client identity.
  Surviving test: `backend/src/supabase/supabase.service.spec.ts:102` — SupabaseService > warns and builds a keyless local client when no key and no URL are configured.
- Base L71 `init without SUPABASE_SERVICE_ROLE_KEY (L27 if arm1)` — DELETED WITH REASON. The old body only constructed or checked a service instance while manipulating unused environment state; the surviving no-config initialization test exercises the intended missing-key behaviour and asserts the exact factory call and warning.
  Surviving test: `backend/src/supabase/supabase.service.spec.ts:102` — SupabaseService > warns and builds a keyless local client when no key and no URL are configured.
- Base L83 `should handle missing supabase key` — DELETED WITH REASON. The old body only deleted/read/restored a process environment property without invoking the product; the surviving no-config initialization test asserts the actual empty key passed to the client factory and exact warning without reading environment credentials.
  Surviving test: `backend/src/supabase/supabase.service.spec.ts:102` — SupabaseService > warns and builds a keyless local client when no key and no URL are configured.
- Base L95 `should warn when all key sources return empty` — FOLDED. The keyless initialization test makes the same no-config onModuleInit call and now asserts exact local URL/empty key/options, the exact warning and served client identity.
  Surviving test: `backend/src/supabase/supabase.service.spec.ts:102` — SupabaseService > warns and builds a keyless local client when no key and no URL are configured.
- Base L106 `should warn when no Supabase key is configured` — DELETED WITH REASON. The old body only constructed or checked a service instance while manipulating unused environment state; the surviving no-config initialization test exercises the intended missing-key behaviour and asserts the exact factory call and warning.
  Surviving test: `backend/src/supabase/supabase.service.spec.ts:102` — SupabaseService > warns and builds a keyless local client when no key and no URL are configured.

## backend/src/assignments/assignments.controller.spec.ts

Declarations: base 9; launch 5; current 5.

### Base declarations

- L39: AssignmentsController > should be defined [occurrence 0]
- L43: AssignmentsController > should have GET methods [occurrence 0]
- L52: AssignmentsController > findAll > should delegate with all filters [occurrence 0]
- L83: AssignmentsController > findOne > should return single assignment [occurrence 0]
- L91: AssignmentsController > findForChild > delegates the guard-authorized child id with JWT tenant scope [occurrence 0]
- L108: AssignmentsController > findAll — user absent [occurrence 0]
- L114: AssignmentsController > findAll — falsy tenant/sub [occurrence 0]
- L125: AssignmentsController > findOne — user absent [occurrence 0]
- L133: AssignmentsController > findOne — falsy tenant/sub [occurrence 0]

### Current declarations

- L42: AssignmentsController > routes findAll, findOne and findForChild as GET handlers [occurrence 0]
- L57: AssignmentsController > findAll > should delegate with all filters [occurrence 0]
- L88: AssignmentsController > findOne > should return single assignment [occurrence 0]
- L96: AssignmentsController > findForChild > delegates the guard-authorized child id with JWT tenant scope [occurrence 0]
- L133: AssignmentsController > missing or falsy identity is refused before any service call > `${name} — ${label} → ForbiddenException(Tenant context required)` [occurrence 0]

### Absent-at-launch dispositions

- Base L39 `should be defined` — DELETED WITH REASON. The surviving single-assignment test constructs the injected controller, invokes it and asserts the returned assignment, which subsumes an instance-defined check.
  Surviving test: `backend/src/assignments/assignments.controller.spec.ts:88` — AssignmentsController > findOne > should return single assignment.
- Base L43 `should have GET methods` — DELETED WITH REASON. The surviving route-metadata test visits the same three handlers and asserts RequestMethod.GET for each, which is stronger than only checking that their properties exist.
  Surviving test: `backend/src/assignments/assignments.controller.spec.ts:42` — AssignmentsController > routes findAll, findOne and findForChild as GET handlers.
- Base L108 `findAll — user absent` — FOLDED. The nested handler/identity loop invokes the same route with the original absent/falsy identity shape and asserts ForbiddenException, its exact tenant-context message and zero calls to every service mock.
  Surviving test: `backend/src/assignments/assignments.controller.spec.ts:133` — AssignmentsController > missing or falsy identity is refused before any service call > `${name} — ${label} → ForbiddenException(Tenant context required)`. Row: findAll / user absent.
- Base L114 `findAll — falsy tenant/sub` — FOLDED. The nested handler/identity loop invokes the same route with the original absent/falsy identity shape and asserts ForbiddenException, its exact tenant-context message and zero calls to every service mock.
  Surviving test: `backend/src/assignments/assignments.controller.spec.ts:133` — AssignmentsController > missing or falsy identity is refused before any service call > `${name} — ${label} → ForbiddenException(Tenant context required)`. Row: findAll / falsy tenant/sub.
- Base L125 `findOne — user absent` — FOLDED. The nested handler/identity loop invokes the same route with the original absent/falsy identity shape and asserts ForbiddenException, its exact tenant-context message and zero calls to every service mock.
  Surviving test: `backend/src/assignments/assignments.controller.spec.ts:133` — AssignmentsController > missing or falsy identity is refused before any service call > `${name} — ${label} → ForbiddenException(Tenant context required)`. Row: findOne / user absent.
- Base L133 `findOne — falsy tenant/sub` — FOLDED. The nested handler/identity loop invokes the same route with the original absent/falsy identity shape and asserts ForbiddenException, its exact tenant-context message and zero calls to every service mock.
  Surviving test: `backend/src/assignments/assignments.controller.spec.ts:133` — AssignmentsController > missing or falsy identity is refused before any service call > `${name} — ${label} → ForbiddenException(Tenant context required)`. Row: findOne / falsy tenant/sub.

## Executed verification

Command: `python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 pnpm --filter backend exec jest --runTestsByPath src/grades/assessments/assessments.controller.spec.ts --maxWorkers=2 --colors=false --json --outputFile="$G11_C03_SCRATCH/grades.json"`

    Test results written to: ../../../../../.hermes/cache/scratch/g11-c03-Rz9GON/grades.json

Command: `cd /Users/milton/.hermes/cache/scratch/g11-c03-Rz9GON/base/backend && nice -n 10 /opt/homebrew/Cellar/node/26.14.0_2/bin/node "/Users/milton/Projects/BrightPath-runtime/work/w-g11-c03-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js" "--runTestsByPath" "src/parents/parents.service.spec.ts" "--maxWorkers=2" "--colors=false" "--json" "--outputFile" "/Users/milton/.hermes/cache/scratch/g11-c03-Rz9GON/parents-base.json" "--coverage" "--coverageDirectory" "/Users/milton/.hermes/cache/scratch/g11-c03-Rz9GON/cov-parents-base" "--coverageReporters=json-summary" "--coverageReporters=json" "--coverageReporters=text-summary" "--collectCoverageFrom=parents/**/*.ts" "--collectCoverageFrom=!**/*.spec.ts" "--collectCoverageFrom=!**/*.spec-helper.ts" "--collectCoverageFrom=!**/*.test.ts" "--collectCoverageFrom=!**/*.d.ts" "--coverageThreshold={}"`

    Test results written to: ../../parents-base.json

Command: `cd /Users/milton/Projects/BrightPath-runtime/work/w-g11-c03-1222/backend && nice -n 10 /opt/homebrew/Cellar/node/26.14.0_2/bin/node "/Users/milton/Projects/BrightPath-runtime/work/w-g11-c03-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js" "--runTestsByPath" "src/parents/parents.service.spec.ts" "--maxWorkers=2" "--colors=false" "--json" "--outputFile" "/Users/milton/.hermes/cache/scratch/g11-c03-Rz9GON/parents-current.json" "--coverage" "--coverageDirectory" "/Users/milton/.hermes/cache/scratch/g11-c03-Rz9GON/cov-parents-current" "--coverageReporters=json-summary" "--coverageReporters=json" "--coverageReporters=text-summary" "--collectCoverageFrom=parents/**/*.ts" "--collectCoverageFrom=!**/*.spec.ts" "--collectCoverageFrom=!**/*.spec-helper.ts" "--collectCoverageFrom=!**/*.test.ts" "--collectCoverageFrom=!**/*.d.ts" "--coverageThreshold={}"`

    Test results written to: ../../../../../.hermes/cache/scratch/g11-c03-Rz9GON/parents-current.json

Command: `cd /Users/milton/.hermes/cache/scratch/g11-c03-Rz9GON/base/backend && nice -n 10 /opt/homebrew/Cellar/node/26.14.0_2/bin/node "/Users/milton/Projects/BrightPath-runtime/work/w-g11-c03-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js" "--runTestsByPath" "src/messages/messages.controller.spec.ts" "--maxWorkers=2" "--colors=false" "--json" "--outputFile" "/Users/milton/.hermes/cache/scratch/g11-c03-Rz9GON/messages-base.json" "--coverage" "--coverageDirectory" "/Users/milton/.hermes/cache/scratch/g11-c03-Rz9GON/cov-messages-base" "--coverageReporters=json-summary" "--coverageReporters=json" "--coverageReporters=text-summary" "--collectCoverageFrom=messages/**/*.ts" "--collectCoverageFrom=!**/*.spec.ts" "--collectCoverageFrom=!**/*.spec-helper.ts" "--collectCoverageFrom=!**/*.test.ts" "--collectCoverageFrom=!**/*.d.ts" "--coverageThreshold={}"`

    Test results written to: ../../messages-base.json

Command: `cd /Users/milton/Projects/BrightPath-runtime/work/w-g11-c03-1222/backend && nice -n 10 /opt/homebrew/Cellar/node/26.14.0_2/bin/node "/Users/milton/Projects/BrightPath-runtime/work/w-g11-c03-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js" "--runTestsByPath" "src/messages/messages.controller.spec.ts" "--maxWorkers=2" "--colors=false" "--json" "--outputFile" "/Users/milton/.hermes/cache/scratch/g11-c03-Rz9GON/messages-current.json" "--coverage" "--coverageDirectory" "/Users/milton/.hermes/cache/scratch/g11-c03-Rz9GON/cov-messages-current" "--coverageReporters=json-summary" "--coverageReporters=json" "--coverageReporters=text-summary" "--collectCoverageFrom=messages/**/*.ts" "--collectCoverageFrom=!**/*.spec.ts" "--collectCoverageFrom=!**/*.spec-helper.ts" "--collectCoverageFrom=!**/*.test.ts" "--collectCoverageFrom=!**/*.d.ts" "--coverageThreshold={}"`

    Test results written to: ../../../../../.hermes/cache/scratch/g11-c03-Rz9GON/messages-current.json

Command: `python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 pnpm --filter backend exec jest --runTestsByPath src/activities/activities.controller.spec.ts --maxWorkers=2 --colors=false --json --outputFile="$G11_C03_SCRATCH/activities.json"`

    Test results written to: ../../../../../.hermes/cache/scratch/g11-c03-Rz9GON/activities.json

Command: `cd /Users/milton/.hermes/cache/scratch/g11-c03-Rz9GON/base/backend && nice -n 10 /opt/homebrew/Cellar/node/26.14.0_2/bin/node "/Users/milton/Projects/BrightPath-runtime/work/w-g11-c03-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js" "--runTestsByPath" "src/supabase/supabase.service.spec.ts" "--maxWorkers=2" "--colors=false" "--json" "--outputFile" "/Users/milton/.hermes/cache/scratch/g11-c03-Rz9GON/supabase-base.json" "--coverage" "--coverageDirectory" "/Users/milton/.hermes/cache/scratch/g11-c03-Rz9GON/cov-supabase-base" "--coverageReporters=json-summary" "--coverageReporters=json" "--coverageReporters=text-summary" "--collectCoverageFrom=supabase/**/*.ts" "--collectCoverageFrom=!**/*.spec.ts" "--collectCoverageFrom=!**/*.spec-helper.ts" "--collectCoverageFrom=!**/*.test.ts" "--collectCoverageFrom=!**/*.d.ts" "--coverageThreshold={}"`

    Test results written to: ../../supabase-base.json

Command: `cd /Users/milton/Projects/BrightPath-runtime/work/w-g11-c03-1222/backend && nice -n 10 /opt/homebrew/Cellar/node/26.14.0_2/bin/node "/Users/milton/Projects/BrightPath-runtime/work/w-g11-c03-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js" "--runTestsByPath" "src/supabase/supabase.service.spec.ts" "--maxWorkers=2" "--colors=false" "--json" "--outputFile" "/Users/milton/.hermes/cache/scratch/g11-c03-Rz9GON/supabase-current.json" "--coverage" "--coverageDirectory" "/Users/milton/.hermes/cache/scratch/g11-c03-Rz9GON/cov-supabase-current" "--coverageReporters=json-summary" "--coverageReporters=json" "--coverageReporters=text-summary" "--collectCoverageFrom=supabase/**/*.ts" "--collectCoverageFrom=!**/*.spec.ts" "--collectCoverageFrom=!**/*.spec-helper.ts" "--collectCoverageFrom=!**/*.test.ts" "--collectCoverageFrom=!**/*.d.ts" "--coverageThreshold={}"`

    Test results written to: ../../../../../.hermes/cache/scratch/g11-c03-Rz9GON/supabase-current.json

Command: `python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 pnpm --filter backend exec jest --runTestsByPath src/assignments/assignments.controller.spec.ts --maxWorkers=2 --colors=false --json --outputFile="$G11_C03_SCRATCH/assignments.json"`

    Test results written to: ../../../../../.hermes/cache/scratch/g11-c03-Rz9GON/assignments.json

Command: `node "$G11_C03_SCRATCH/run.mjs" mutations`

    G11 MUTATIONS_RESTORED Tests:       117 skipped, 20 passed, 137 total

Command: `nice -n 10 pnpm --filter backend exec eslint src/parents/parents.service.spec.ts --max-warnings=0 && printf 'G11 LINT parents.service.spec.ts PASS\n'`

    G11 LINT parents.service.spec.ts PASS

Command: `nice -n 10 pnpm --filter backend exec eslint src/messages/messages.controller.spec.ts --max-warnings=0 && printf 'G11 LINT messages.controller.spec.ts PASS\n'`

    G11 LINT messages.controller.spec.ts PASS

Command: `node scripts/check-backend-jest-mount-scope.mjs`

    PASS: 7056 backend jest specs read only inside backend/ (INV-VERIFY-097)

Command: `node --test scripts/script-tests-registered.test.mjs`

    ℹ duration_ms 172.800667

Command: `nice -n 10 pnpm --filter backend exec eslint src/supabase/supabase.service.spec.ts --max-warnings=0 && printf 'G11 LINT supabase.service.spec.ts PASS\n'`

    G11 LINT supabase.service.spec.ts PASS

Command: `python3 scripts/count-assertion-free-specs.py --selftest`

    PASS: assertion-free detector selftest (3 positive, 2 negative shapes)

Command: `python3 scripts/count-assertion-free-specs.py backend/src 800 0`

    175

Command: `nice -n 10 env SCAN_ROOT=backend/src TEST_SUFFIXES=.spec.ts LABEL=backend EXCLUDE_CATCH_SWALLOW=1 BASELINE_FILE=backend/.vacuous-test-baseline MIN_FILES=1300 MIN_BLOCKS=19000 sh scripts/portal-vacuous-test-ratchet.sh`

    PASS (improved — tighten with: sh scripts/portal-vacuous-test-ratchet.sh --update)

Command: `nice -n 10 env SCAN_ROOT=backend/src TEST_SUFFIXES=.spec.ts EXCLUDE_CATCH_SWALLOW=1 sh scripts/portal-vacuous-test-ratchet.sh --list`

    backend/src/release-authority/release-authority-pre-principal.helper.spec.ts:33 guarded-only

Command: `node --check "$G11_C03_SCRATCH/verify.mjs" && node "$G11_C03_SCRATCH/verify.mjs" && git diff --check`

    G11 FINAL_VERIFICATION PASS

## Module coverage (diagnostic single-spec selectors)

No non-test production statements/functions were added or modified; uncovered changed production lines: none. Whole-backend canonical coverage is not claimed.

parents: {"base": {"lines": {"total": 379, "covered": 123, "skipped": 0, "pct": 32.45}, "statements": {"total": 432, "covered": 143, "skipped": 0, "pct": 33.1}, "functions": {"total": 85, "covered": 41, "skipped": 0, "pct": 48.23}, "branches": {"total": 306, "covered": 99, "skipped": 0, "pct": 32.35}, "branchesTrue": {"total": 0, "covered": 0, "skipped": 0, "pct": 100}}, "current": {"lines": {"total": 379, "covered": 123, "skipped": 0, "pct": 32.45}, "statements": {"total": 432, "covered": 143, "skipped": 0, "pct": 33.1}, "functions": {"total": 85, "covered": 41, "skipped": 0, "pct": 48.23}, "branches": {"total": 306, "covered": 99, "skipped": 0, "pct": 32.35}, "branchesTrue": {"total": 0, "covered": 0, "skipped": 0, "pct": 100}}, "selector": "src/parents/parents.service.spec.ts on both sides; diagnostic single-spec coverage of parents/**/*.ts", "uncovered_changed_production_lines": []}

messages: {"base": {"lines": {"total": 1262, "covered": 277, "skipped": 0, "pct": 21.94}, "statements": {"total": 1392, "covered": 294, "skipped": 0, "pct": 21.12}, "functions": {"total": 268, "covered": 10, "skipped": 0, "pct": 3.73}, "branches": {"total": 805, "covered": 88, "skipped": 0, "pct": 10.93}, "branchesTrue": {"total": 0, "covered": 0, "skipped": 0, "pct": 100}}, "current": {"lines": {"total": 1262, "covered": 277, "skipped": 0, "pct": 21.94}, "statements": {"total": 1392, "covered": 294, "skipped": 0, "pct": 21.12}, "functions": {"total": 268, "covered": 10, "skipped": 0, "pct": 3.73}, "branches": {"total": 805, "covered": 88, "skipped": 0, "pct": 10.93}, "branchesTrue": {"total": 0, "covered": 0, "skipped": 0, "pct": 100}}, "selector": "src/messages/messages.controller.spec.ts on both sides; diagnostic single-spec coverage of messages/**/*.ts", "uncovered_changed_production_lines": []}

supabase: {"base": {"lines": {"total": 19, "covered": 15, "skipped": 0, "pct": 78.94}, "statements": {"total": 23, "covered": 17, "skipped": 0, "pct": 73.91}, "functions": {"total": 3, "covered": 3, "skipped": 0, "pct": 100}, "branches": {"total": 14, "covered": 13, "skipped": 0, "pct": 92.85}, "branchesTrue": {"total": 0, "covered": 0, "skipped": 0, "pct": "Unknown"}}, "current": {"lines": {"total": 19, "covered": 15, "skipped": 0, "pct": 78.94}, "statements": {"total": 23, "covered": 17, "skipped": 0, "pct": 73.91}, "functions": {"total": 3, "covered": 3, "skipped": 0, "pct": 100}, "branches": {"total": 14, "covered": 13, "skipped": 0, "pct": 92.85}, "branchesTrue": {"total": 0, "covered": 0, "skipped": 0, "pct": "Unknown"}}, "selector": "src/supabase/supabase.service.spec.ts on both sides; diagnostic single-spec coverage of supabase/**/*.ts", "uncovered_changed_production_lines": []}

## Fixed-rule folded sample

First twenty FOLDED declarations with controller calls in the largest-loss reviewed file (exams.controller.spec.ts), ordered by base source line; exclude the construction-only test. This is the already-reviewed global folded population, not twenty additional c03 classifications.

Held: 20/20. Failing runs must name the selected tests and real matcher failures; runtime/import errors do not qualify.

- createSession — user absent (base L1092): backend/src/exams/exams-sessions.controller.ts::createSession changed to `return { wrong: true };`; Tests:       2 failed, 135 skipped, 137 total; at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c03-Rz9GON/base/backend/src/exams/exams.controller.spec.ts:1237:26).
- createSession — falsy tenant/sub (base L1100): backend/src/exams/exams-sessions.controller.ts::createSession changed to `return { wrong: true };`; Tests:       2 failed, 135 skipped, 137 total; at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c03-Rz9GON/base/backend/src/exams/exams.controller.spec.ts:1237:26).
- findAllSessions — user absent (base L1111): backend/src/exams/exams-sessions.controller.ts::findAllSessions changed to `return { wrong: true };`; Tests:       2 failed, 135 skipped, 137 total; at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c03-Rz9GON/base/backend/src/exams/exams.controller.spec.ts:1237:26).
- findAllSessions — falsy tenant/sub (base L1119): backend/src/exams/exams-sessions.controller.ts::findAllSessions changed to `return { wrong: true };`; Tests:       2 failed, 135 skipped, 137 total; at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c03-Rz9GON/base/backend/src/exams/exams.controller.spec.ts:1237:26).
- findOneSession — user absent (base L1130): backend/src/exams/exams-sessions.controller.ts::findOneSession changed to `return { wrong: true };`; Tests:       2 failed, 135 skipped, 137 total; at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c03-Rz9GON/base/backend/src/exams/exams.controller.spec.ts:1237:26).
- findOneSession — falsy tenant/sub (base L1141): backend/src/exams/exams-sessions.controller.ts::findOneSession changed to `return { wrong: true };`; Tests:       2 failed, 135 skipped, 137 total; at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c03-Rz9GON/base/backend/src/exams/exams.controller.spec.ts:1237:26).
- updateSession — user absent (base L1154): backend/src/exams/exams-sessions.controller.ts::updateSession changed to `return { wrong: true };`; Tests:       2 failed, 135 skipped, 137 total; at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c03-Rz9GON/base/backend/src/exams/exams.controller.spec.ts:1237:26).
- updateSession — falsy tenant/sub (base L1166): backend/src/exams/exams-sessions.controller.ts::updateSession changed to `return { wrong: true };`; Tests:       2 failed, 135 skipped, 137 total; at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c03-Rz9GON/base/backend/src/exams/exams.controller.spec.ts:1237:26).
- getStatistics — user absent (base L1178): backend/src/exams/exams-sessions.controller.ts::getStatistics changed to `return { wrong: true };`; Tests:       2 failed, 135 skipped, 137 total; at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c03-Rz9GON/base/backend/src/exams/exams.controller.spec.ts:1237:26).
- getStatistics — falsy tenant/sub (base L1189): backend/src/exams/exams-sessions.controller.ts::getStatistics changed to `return { wrong: true };`; Tests:       2 failed, 135 skipped, 137 total; at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c03-Rz9GON/base/backend/src/exams/exams.controller.spec.ts:1237:26).
- createTimetableEntry — user absent (base L1202): backend/src/exams/exams.controller.ts::createTimetableEntry changed to `return { wrong: true };`; Tests:       2 failed, 135 skipped, 137 total; at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c03-Rz9GON/base/backend/src/exams/exams.controller.spec.ts:1237:26).
- createTimetableEntry — falsy tenant/sub (base L1210): backend/src/exams/exams.controller.ts::createTimetableEntry changed to `return { wrong: true };`; Tests:       2 failed, 135 skipped, 137 total; at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c03-Rz9GON/base/backend/src/exams/exams.controller.spec.ts:1237:26).
- getTimetable — user absent (base L1221): backend/src/exams/exams.controller.ts::getTimetable changed to `return { wrong: true };`; Tests:       2 failed, 135 skipped, 137 total; at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c03-Rz9GON/base/backend/src/exams/exams.controller.spec.ts:1237:26).
- getTimetable — falsy tenant/sub (base L1232): backend/src/exams/exams.controller.ts::getTimetable changed to `return { wrong: true };`; Tests:       2 failed, 135 skipped, 137 total; at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c03-Rz9GON/base/backend/src/exams/exams.controller.spec.ts:1237:26).
- getSeating — user absent (base L1242): backend/src/exams/exams.controller.ts::getSeating changed to `return { wrong: true };`; Tests:       2 failed, 135 skipped, 137 total; at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c03-Rz9GON/base/backend/src/exams/exams.controller.spec.ts:1237:26).
- getSeating — falsy tenant/sub (base L1253): backend/src/exams/exams.controller.ts::getSeating changed to `return { wrong: true };`; Tests:       2 failed, 135 skipped, 137 total; at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c03-Rz9GON/base/backend/src/exams/exams.controller.spec.ts:1237:26).
- getStudentSeating — user absent (base L1263): backend/src/exams/exams.controller.ts::getStudentSeating changed to `return { wrong: true };`; Tests:       2 failed, 135 skipped, 137 total; at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c03-Rz9GON/base/backend/src/exams/exams.controller.spec.ts:1237:26).
- getStudentSeating — falsy tenant/sub (base L1275): backend/src/exams/exams.controller.ts::getStudentSeating changed to `return { wrong: true };`; Tests:       2 failed, 135 skipped, 137 total; at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c03-Rz9GON/base/backend/src/exams/exams.controller.spec.ts:1237:26).
- assignInvigilator — user absent (base L1287): backend/src/exams/exams-operations.controller.ts::assignInvigilator changed to `return { wrong: true };`; Tests:       2 failed, 135 skipped, 137 total; at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c03-Rz9GON/base/backend/src/exams/exams.controller.spec.ts:1237:26).
- assignInvigilator — falsy tenant/sub (base L1295): backend/src/exams/exams-operations.controller.ts::assignInvigilator changed to `return { wrong: true };`; Tests:       2 failed, 135 skipped, 137 total; at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/g11-c03-Rz9GON/base/backend/src/exams/exams.controller.spec.ts:1237:26).

## Follow-ups


## Unrun

- Whole backend suite, full CI, Docker, production, contract generation (outside this lane).
- Backend tsc/build and module-wide selectors were not run: the lane changes only three specs, adds/modifies no production lines, and expressly requires single-spec runs rather than folder/full-suite runs.
- The production Gate [11] wrapper was not rerun here; its 2075 floor is unchanged, and the requested raw detector count with a zero measurement floor is not a claim that the wrapper passes.
- The remaining programme files outside these six are not reviewed or admitted by c03.

## LESSONS

- Paginated JSON was initially parsed as complete | read every page before parsing | scratch report.py:read_all, not a repository defect | reject empty intermediate pages and let JSON reject truncated input | full six-file inventory now parses; the initial truncated parse raised JSONDecodeError.
- Hand-wrapped expect failed Prettier | corrected wrapping without changing the assertion | backend ESLint prettier/prettier | package-local lint refuses before tests/commit | initial 1077:20 prettier/prettier error, then G11 LINT parents.service.spec.ts PASS.
- Long JSON diagnostic lines are clipped by file presentation | keep scalar summaries separate from full Jest reports | scratch run.mjs result serializer | independent coverage-summary.json and five header fields avoid clipped diagnostics | current/base results parsed without rerunning passing tests.
- An absent claim was substituted for explicit null | restored all five null-tenant handlers | messages.controller.spec.ts null-tenant fixtures were replaced by noTenantReq | nullTenantReq asserts its exact runtime shape before the controller refusal | all five explicit-null tests and all five pre-existing absent-claim rows pass.
