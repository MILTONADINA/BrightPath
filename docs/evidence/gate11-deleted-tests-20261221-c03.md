# Gate [11] deleted declarations — continuation c03

Status: PARTIAL. Continuation c03: exactly the six assigned files, in supplied order. Not completion of the 139-file programme.

Base: `6743a871c1499c1cf7385fac111bff9083cc9f2e`. Launch: `0ff3060c915a2bd9f4fa8607d38c026a0973b78b`. Branch: `test/gate11-deleted-tests-c03-20261222`.

Four totals classify declarations absent at launch; restored cases stay in DELETED WITHOUT REASON to preserve the before/after audit trail. Construction-only declarations are not behavioural folds. AST declarations count it.each/loop bodies once, not runtime rows. Unchanged retained declarations are listed separately.

Reviewed files: 3; left in c03: 3; FOLDED 6; RENAMED 2; DELETED WITH REASON 6; DELETED WITHOUT REASON 7; restored 7.

Detector count after: None. Floor, detector, baselines and ratchets remain outside the edit scope.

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

## Executed verification

Command: `python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 pnpm --filter backend exec jest --runTestsByPath src/grades/assessments/assessments.controller.spec.ts --maxWorkers=2 --colors=false --json --outputFile="$G11_C03_SCRATCH/grades.json"`

    Tests:       17 passed, 17 total

Command: `cd /Users/milton/.hermes/cache/scratch/g11-c03-Rz9GON/base/backend && nice -n 10 /opt/homebrew/Cellar/node/26.14.0_2/bin/node "/Users/milton/Projects/BrightPath-runtime/work/w-g11-c03-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js" "--runTestsByPath" "src/parents/parents.service.spec.ts" "--maxWorkers=2" "--colors=false" "--json" "--outputFile" "/Users/milton/.hermes/cache/scratch/g11-c03-Rz9GON/parents-base.json" "--coverage" "--coverageDirectory" "/Users/milton/.hermes/cache/scratch/g11-c03-Rz9GON/cov-parents-base" "--coverageReporters=json-summary" "--coverageReporters=json" "--coverageReporters=text-summary" "--collectCoverageFrom=parents/**/*.ts" "--collectCoverageFrom=!**/*.spec.ts" "--collectCoverageFrom=!**/*.spec-helper.ts" "--collectCoverageFrom=!**/*.test.ts" "--collectCoverageFrom=!**/*.d.ts" "--coverageThreshold={}"`

    Tests:       54 passed, 54 total

Command: `cd /Users/milton/Projects/BrightPath-runtime/work/w-g11-c03-1222/backend && nice -n 10 /opt/homebrew/Cellar/node/26.14.0_2/bin/node "/Users/milton/Projects/BrightPath-runtime/work/w-g11-c03-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js" "--runTestsByPath" "src/parents/parents.service.spec.ts" "--maxWorkers=2" "--colors=false" "--json" "--outputFile" "/Users/milton/.hermes/cache/scratch/g11-c03-Rz9GON/parents-current.json" "--coverage" "--coverageDirectory" "/Users/milton/.hermes/cache/scratch/g11-c03-Rz9GON/cov-parents-current" "--coverageReporters=json-summary" "--coverageReporters=json" "--coverageReporters=text-summary" "--collectCoverageFrom=parents/**/*.ts" "--collectCoverageFrom=!**/*.spec.ts" "--collectCoverageFrom=!**/*.spec-helper.ts" "--collectCoverageFrom=!**/*.test.ts" "--collectCoverageFrom=!**/*.d.ts" "--coverageThreshold={}"`

    Tests:       56 passed, 56 total

Command: `cd /Users/milton/.hermes/cache/scratch/g11-c03-Rz9GON/base/backend && nice -n 10 /opt/homebrew/Cellar/node/26.14.0_2/bin/node "/Users/milton/Projects/BrightPath-runtime/work/w-g11-c03-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js" "--runTestsByPath" "src/messages/messages.controller.spec.ts" "--maxWorkers=2" "--colors=false" "--json" "--outputFile" "/Users/milton/.hermes/cache/scratch/g11-c03-Rz9GON/messages-base.json" "--coverage" "--coverageDirectory" "/Users/milton/.hermes/cache/scratch/g11-c03-Rz9GON/cov-messages-base" "--coverageReporters=json-summary" "--coverageReporters=json" "--coverageReporters=text-summary" "--collectCoverageFrom=messages/**/*.ts" "--collectCoverageFrom=!**/*.spec.ts" "--collectCoverageFrom=!**/*.spec-helper.ts" "--collectCoverageFrom=!**/*.test.ts" "--collectCoverageFrom=!**/*.d.ts" "--coverageThreshold={}"`

    Tests:       10 passed, 10 total

Command: `cd /Users/milton/Projects/BrightPath-runtime/work/w-g11-c03-1222/backend && nice -n 10 /opt/homebrew/Cellar/node/26.14.0_2/bin/node "/Users/milton/Projects/BrightPath-runtime/work/w-g11-c03-1222/node_modules/.pnpm/jest@30.5.2_@types+node@25.9.9_babel-plugin-macros@3.1.0_ts-node@10.9.2_@swc+core@1.16.18_@sw_z2jyg7gvmvdued7gk2bj53juza/node_modules/jest/bin/jest.js" "--runTestsByPath" "src/messages/messages.controller.spec.ts" "--maxWorkers=2" "--colors=false" "--json" "--outputFile" "/Users/milton/.hermes/cache/scratch/g11-c03-Rz9GON/messages-current.json" "--coverage" "--coverageDirectory" "/Users/milton/.hermes/cache/scratch/g11-c03-Rz9GON/cov-messages-current" "--coverageReporters=json-summary" "--coverageReporters=json" "--coverageReporters=text-summary" "--collectCoverageFrom=messages/**/*.ts" "--collectCoverageFrom=!**/*.spec.ts" "--collectCoverageFrom=!**/*.spec-helper.ts" "--collectCoverageFrom=!**/*.test.ts" "--collectCoverageFrom=!**/*.d.ts" "--coverageThreshold={}"`

    Tests:       15 passed, 15 total

Command: `nice -n 10 pnpm --filter backend exec eslint src/parents/parents.service.spec.ts --max-warnings=0 && printf 'G11 LINT parents.service.spec.ts PASS\n'`

    G11 LINT parents.service.spec.ts PASS

Command: `nice -n 10 pnpm --filter backend exec eslint src/messages/messages.controller.spec.ts --max-warnings=0 && printf 'G11 LINT messages.controller.spec.ts PASS\n'`

    G11 LINT messages.controller.spec.ts PASS

Command: `node scripts/check-backend-jest-mount-scope.mjs`

    PASS: 7056 backend jest specs read only inside backend/ (INV-VERIFY-097)

Command: `node --test scripts/script-tests-registered.test.mjs`

    ℹ pass 15

## Module coverage (diagnostic single-spec selectors)

No non-test production statements/functions were added or modified; uncovered changed production lines: none. Whole-backend canonical coverage is not claimed.

parents: {"base": {"lines": {"total": 379, "covered": 123, "skipped": 0, "pct": 32.45}, "statements": {"total": 432, "covered": 143, "skipped": 0, "pct": 33.1}, "functions": {"total": 85, "covered": 41, "skipped": 0, "pct": 48.23}, "branches": {"total": 306, "covered": 99, "skipped": 0, "pct": 32.35}, "branchesTrue": {"total": 0, "covered": 0, "skipped": 0, "pct": 100}}, "current": {"lines": {"total": 379, "covered": 123, "skipped": 0, "pct": 32.45}, "statements": {"total": 432, "covered": 143, "skipped": 0, "pct": 33.1}, "functions": {"total": 85, "covered": 41, "skipped": 0, "pct": 48.23}, "branches": {"total": 306, "covered": 99, "skipped": 0, "pct": 32.35}, "branchesTrue": {"total": 0, "covered": 0, "skipped": 0, "pct": 100}}, "selector": "src/parents/parents.service.spec.ts on both sides; diagnostic single-spec coverage of parents/**/*.ts", "uncovered_changed_production_lines": []}

messages: {"base": {"lines": {"total": 1262, "covered": 277, "skipped": 0, "pct": 21.94}, "statements": {"total": 1392, "covered": 294, "skipped": 0, "pct": 21.12}, "functions": {"total": 268, "covered": 10, "skipped": 0, "pct": 3.73}, "branches": {"total": 805, "covered": 88, "skipped": 0, "pct": 10.93}, "branchesTrue": {"total": 0, "covered": 0, "skipped": 0, "pct": 100}}, "current": {"lines": {"total": 1262, "covered": 277, "skipped": 0, "pct": 21.94}, "statements": {"total": 1392, "covered": 294, "skipped": 0, "pct": 21.12}, "functions": {"total": 268, "covered": 10, "skipped": 0, "pct": 3.73}, "branches": {"total": 805, "covered": 88, "skipped": 0, "pct": 10.93}, "branchesTrue": {"total": 0, "covered": 0, "skipped": 0, "pct": 100}}, "selector": "src/messages/messages.controller.spec.ts on both sides; diagnostic single-spec coverage of messages/**/*.ts", "uncovered_changed_production_lines": []}

## Fixed-rule folded sample

None

Held: 0/20. Failing runs must name the selected tests and real matcher failures; runtime/import errors do not qualify.


## Follow-ups


## Unrun

- Whole backend suite, full CI, Docker, production, contract generation (outside this lane).

## LESSONS

- Paginated JSON was initially parsed as complete | read every page before parsing | scratch report.py:read_all, not a repository defect | reject empty intermediate pages and let JSON reject truncated input | full six-file inventory now parses; the initial truncated parse raised JSONDecodeError.
- Hand-wrapped expect failed Prettier | corrected wrapping without changing the assertion | backend ESLint prettier/prettier | package-local lint refuses before tests/commit | initial 1077:20 prettier/prettier error, then G11 LINT parents.service.spec.ts PASS.
- Long JSON diagnostic lines are clipped by file presentation | keep scalar summaries separate from full Jest reports | scratch run.mjs result serializer | independent coverage-summary.json and five header fields avoid clipped diagnostics | current/base results parsed without rerunning passing tests.
- An absent claim was substituted for explicit null | restored all five null-tenant handlers | messages.controller.spec.ts null-tenant fixtures were replaced by noTenantReq | nullTenantReq asserts its exact runtime shape before the controller refusal | all five explicit-null tests and all five pre-existing absent-claim rows pass.
