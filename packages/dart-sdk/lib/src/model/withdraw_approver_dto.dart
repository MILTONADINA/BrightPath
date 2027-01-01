//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'withdraw_approver_dto.g.dart';

/// WithdrawApproverDto
///
/// Properties:
/// * [intentId]
/// * [family]
/// * [reason]
@BuiltValue()
abstract class WithdrawApproverDto
    implements Built<WithdrawApproverDto, WithdrawApproverDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'family')
  WithdrawApproverDtoFamilyEnum get family;
  // enum familyEnum {  admissions.evidence_criteria,  admissions.offer_terms,  admissions.expiry,  admissions.capacity,  progression.policy,  conduct.purpose_grants,  conduct.safety_appointments,  conduct.retention_appointments,  university.research_panels,  university.research_catalogue,  university.research_capabilities,  university.research_progress,  university.research_submission,  university.research_ethics,  university.research_examination,  university.research_awards,  university.exam_moderation,  university.exam_results,  university.exam_progression,  university.exam_classification,  university.qualification_verification,  university.provider_admission,  university.prior_achievement,  university.waivers,  university.conflict_clearance,  boarding.placement_assignments,  boarding.welfare_assignments,  security.round_assignments,  security.entry_procedures,  security.work_order_types,  security.facility_safety,  access.duty_conflicts,  lms.external_resources,  lms.guardian_access,  lms.accommodations,  lms.discussion_policy,  lms.completion_evidence,  lms.transfer_limits,  lms.measurement_evidence,  lms.media_representations,  tvet.competency_rules,  tvet.evidence_invalidation,  alumni.quiet_hours,  academic.publication_policy,  academic.assessment_policy,  institution.programme,  analytics.participation_definition,  exchange.external_identifiers,  staff_department,  staff_subject_assignment,  developmental_milestone,  student-achievement,  student-certificate,  sports-team-membership,  privacy.legal_hold,  academic.subject_catalogue,  security.retention_policy,  operation_evidence_collection,  report_card_delivery,  competency_assessor_qualifications,  placement_records,  alumni.directory_disclosure,  alumni.cost_owner,  METRIC_VALUES,  GEOGRAPHY,  JOURNEY,  WIRE_PREREQUISITE,  communication.audience,  communication.quiet_hours,  lms.discussion_holds,  lms.discussion_retention,  lms.offline_quiz_proofs,  attendance_session,  attendance_unit,  attendance_qr,  attendance_remark,  attendance_capture,  attendance_card_revocation,  tertiary_attendance_capability_grant,  tertiary_attendance_rule,  quiz.policy,  quiz.accommodation,  FINANCE_SUPPLIER,  FINANCE_PURCHASE_ORDER,  national_exam_result,  evidence_hold,  employment.assignments,  university.research_ethics_approval,  university.research_supervisor_assignment,  university.research_examiner_appointment,  university.research_result_issue,  university.research_data_grant_issue,  cohort_section_link,  decision_vocabularies,  examiner_rules,  supervision_rules,  capstone_rules,  guardian_review,  };

  @BuiltValueField(wireName: r'reason')
  String get reason;

  WithdrawApproverDto._();

  factory WithdrawApproverDto([void updates(WithdrawApproverDtoBuilder b)]) =
      _$WithdrawApproverDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WithdrawApproverDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WithdrawApproverDto> get serializer =>
      _$WithdrawApproverDtoSerializer();
}

class _$WithdrawApproverDtoSerializer
    implements PrimitiveSerializer<WithdrawApproverDto> {
  @override
  final Iterable<Type> types = const [
    WithdrawApproverDto,
    _$WithdrawApproverDto
  ];

  @override
  final String wireName = r'WithdrawApproverDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WithdrawApproverDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'family';
    yield serializers.serialize(
      object.family,
      specifiedType: const FullType(WithdrawApproverDtoFamilyEnum),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    WithdrawApproverDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required WithdrawApproverDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'family':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(WithdrawApproverDtoFamilyEnum),
          ) as WithdrawApproverDtoFamilyEnum;
          result.family = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WithdrawApproverDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WithdrawApproverDtoBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}

class WithdrawApproverDtoFamilyEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'admissions.evidence_criteria')
  static const WithdrawApproverDtoFamilyEnum admissionsPeriodEvidenceCriteria =
      _$withdrawApproverDtoFamilyEnum_admissionsPeriodEvidenceCriteria;
  @BuiltValueEnumConst(wireName: r'admissions.offer_terms')
  static const WithdrawApproverDtoFamilyEnum admissionsPeriodOfferTerms =
      _$withdrawApproverDtoFamilyEnum_admissionsPeriodOfferTerms;
  @BuiltValueEnumConst(wireName: r'admissions.expiry')
  static const WithdrawApproverDtoFamilyEnum admissionsPeriodExpiry =
      _$withdrawApproverDtoFamilyEnum_admissionsPeriodExpiry;
  @BuiltValueEnumConst(wireName: r'admissions.capacity')
  static const WithdrawApproverDtoFamilyEnum admissionsPeriodCapacity =
      _$withdrawApproverDtoFamilyEnum_admissionsPeriodCapacity;
  @BuiltValueEnumConst(wireName: r'progression.policy')
  static const WithdrawApproverDtoFamilyEnum progressionPeriodPolicy =
      _$withdrawApproverDtoFamilyEnum_progressionPeriodPolicy;
  @BuiltValueEnumConst(wireName: r'conduct.purpose_grants')
  static const WithdrawApproverDtoFamilyEnum conductPeriodPurposeGrants =
      _$withdrawApproverDtoFamilyEnum_conductPeriodPurposeGrants;
  @BuiltValueEnumConst(wireName: r'conduct.safety_appointments')
  static const WithdrawApproverDtoFamilyEnum conductPeriodSafetyAppointments =
      _$withdrawApproverDtoFamilyEnum_conductPeriodSafetyAppointments;
  @BuiltValueEnumConst(wireName: r'conduct.retention_appointments')
  static const WithdrawApproverDtoFamilyEnum
      conductPeriodRetentionAppointments =
      _$withdrawApproverDtoFamilyEnum_conductPeriodRetentionAppointments;
  @BuiltValueEnumConst(wireName: r'university.research_panels')
  static const WithdrawApproverDtoFamilyEnum universityPeriodResearchPanels =
      _$withdrawApproverDtoFamilyEnum_universityPeriodResearchPanels;
  @BuiltValueEnumConst(wireName: r'university.research_catalogue')
  static const WithdrawApproverDtoFamilyEnum universityPeriodResearchCatalogue =
      _$withdrawApproverDtoFamilyEnum_universityPeriodResearchCatalogue;
  @BuiltValueEnumConst(wireName: r'university.research_capabilities')
  static const WithdrawApproverDtoFamilyEnum
      universityPeriodResearchCapabilities =
      _$withdrawApproverDtoFamilyEnum_universityPeriodResearchCapabilities;
  @BuiltValueEnumConst(wireName: r'university.research_progress')
  static const WithdrawApproverDtoFamilyEnum universityPeriodResearchProgress =
      _$withdrawApproverDtoFamilyEnum_universityPeriodResearchProgress;
  @BuiltValueEnumConst(wireName: r'university.research_submission')
  static const WithdrawApproverDtoFamilyEnum
      universityPeriodResearchSubmission =
      _$withdrawApproverDtoFamilyEnum_universityPeriodResearchSubmission;
  @BuiltValueEnumConst(wireName: r'university.research_ethics')
  static const WithdrawApproverDtoFamilyEnum universityPeriodResearchEthics =
      _$withdrawApproverDtoFamilyEnum_universityPeriodResearchEthics;
  @BuiltValueEnumConst(wireName: r'university.research_examination')
  static const WithdrawApproverDtoFamilyEnum
      universityPeriodResearchExamination =
      _$withdrawApproverDtoFamilyEnum_universityPeriodResearchExamination;
  @BuiltValueEnumConst(wireName: r'university.research_awards')
  static const WithdrawApproverDtoFamilyEnum universityPeriodResearchAwards =
      _$withdrawApproverDtoFamilyEnum_universityPeriodResearchAwards;
  @BuiltValueEnumConst(wireName: r'university.exam_moderation')
  static const WithdrawApproverDtoFamilyEnum universityPeriodExamModeration =
      _$withdrawApproverDtoFamilyEnum_universityPeriodExamModeration;
  @BuiltValueEnumConst(wireName: r'university.exam_results')
  static const WithdrawApproverDtoFamilyEnum universityPeriodExamResults =
      _$withdrawApproverDtoFamilyEnum_universityPeriodExamResults;
  @BuiltValueEnumConst(wireName: r'university.exam_progression')
  static const WithdrawApproverDtoFamilyEnum universityPeriodExamProgression =
      _$withdrawApproverDtoFamilyEnum_universityPeriodExamProgression;
  @BuiltValueEnumConst(wireName: r'university.exam_classification')
  static const WithdrawApproverDtoFamilyEnum
      universityPeriodExamClassification =
      _$withdrawApproverDtoFamilyEnum_universityPeriodExamClassification;
  @BuiltValueEnumConst(wireName: r'university.qualification_verification')
  static const WithdrawApproverDtoFamilyEnum
      universityPeriodQualificationVerification =
      _$withdrawApproverDtoFamilyEnum_universityPeriodQualificationVerification;
  @BuiltValueEnumConst(wireName: r'university.provider_admission')
  static const WithdrawApproverDtoFamilyEnum universityPeriodProviderAdmission =
      _$withdrawApproverDtoFamilyEnum_universityPeriodProviderAdmission;
  @BuiltValueEnumConst(wireName: r'university.prior_achievement')
  static const WithdrawApproverDtoFamilyEnum universityPeriodPriorAchievement =
      _$withdrawApproverDtoFamilyEnum_universityPeriodPriorAchievement;
  @BuiltValueEnumConst(wireName: r'university.waivers')
  static const WithdrawApproverDtoFamilyEnum universityPeriodWaivers =
      _$withdrawApproverDtoFamilyEnum_universityPeriodWaivers;
  @BuiltValueEnumConst(wireName: r'university.conflict_clearance')
  static const WithdrawApproverDtoFamilyEnum universityPeriodConflictClearance =
      _$withdrawApproverDtoFamilyEnum_universityPeriodConflictClearance;
  @BuiltValueEnumConst(wireName: r'boarding.placement_assignments')
  static const WithdrawApproverDtoFamilyEnum
      boardingPeriodPlacementAssignments =
      _$withdrawApproverDtoFamilyEnum_boardingPeriodPlacementAssignments;
  @BuiltValueEnumConst(wireName: r'boarding.welfare_assignments')
  static const WithdrawApproverDtoFamilyEnum boardingPeriodWelfareAssignments =
      _$withdrawApproverDtoFamilyEnum_boardingPeriodWelfareAssignments;
  @BuiltValueEnumConst(wireName: r'security.round_assignments')
  static const WithdrawApproverDtoFamilyEnum securityPeriodRoundAssignments =
      _$withdrawApproverDtoFamilyEnum_securityPeriodRoundAssignments;
  @BuiltValueEnumConst(wireName: r'security.entry_procedures')
  static const WithdrawApproverDtoFamilyEnum securityPeriodEntryProcedures =
      _$withdrawApproverDtoFamilyEnum_securityPeriodEntryProcedures;
  @BuiltValueEnumConst(wireName: r'security.work_order_types')
  static const WithdrawApproverDtoFamilyEnum securityPeriodWorkOrderTypes =
      _$withdrawApproverDtoFamilyEnum_securityPeriodWorkOrderTypes;
  @BuiltValueEnumConst(wireName: r'security.facility_safety')
  static const WithdrawApproverDtoFamilyEnum securityPeriodFacilitySafety =
      _$withdrawApproverDtoFamilyEnum_securityPeriodFacilitySafety;
  @BuiltValueEnumConst(wireName: r'access.duty_conflicts')
  static const WithdrawApproverDtoFamilyEnum accessPeriodDutyConflicts =
      _$withdrawApproverDtoFamilyEnum_accessPeriodDutyConflicts;
  @BuiltValueEnumConst(wireName: r'lms.external_resources')
  static const WithdrawApproverDtoFamilyEnum lmsPeriodExternalResources =
      _$withdrawApproverDtoFamilyEnum_lmsPeriodExternalResources;
  @BuiltValueEnumConst(wireName: r'lms.guardian_access')
  static const WithdrawApproverDtoFamilyEnum lmsPeriodGuardianAccess =
      _$withdrawApproverDtoFamilyEnum_lmsPeriodGuardianAccess;
  @BuiltValueEnumConst(wireName: r'lms.accommodations')
  static const WithdrawApproverDtoFamilyEnum lmsPeriodAccommodations =
      _$withdrawApproverDtoFamilyEnum_lmsPeriodAccommodations;
  @BuiltValueEnumConst(wireName: r'lms.discussion_policy')
  static const WithdrawApproverDtoFamilyEnum lmsPeriodDiscussionPolicy =
      _$withdrawApproverDtoFamilyEnum_lmsPeriodDiscussionPolicy;
  @BuiltValueEnumConst(wireName: r'lms.completion_evidence')
  static const WithdrawApproverDtoFamilyEnum lmsPeriodCompletionEvidence =
      _$withdrawApproverDtoFamilyEnum_lmsPeriodCompletionEvidence;
  @BuiltValueEnumConst(wireName: r'lms.transfer_limits')
  static const WithdrawApproverDtoFamilyEnum lmsPeriodTransferLimits =
      _$withdrawApproverDtoFamilyEnum_lmsPeriodTransferLimits;
  @BuiltValueEnumConst(wireName: r'lms.measurement_evidence')
  static const WithdrawApproverDtoFamilyEnum lmsPeriodMeasurementEvidence =
      _$withdrawApproverDtoFamilyEnum_lmsPeriodMeasurementEvidence;
  @BuiltValueEnumConst(wireName: r'lms.media_representations')
  static const WithdrawApproverDtoFamilyEnum lmsPeriodMediaRepresentations =
      _$withdrawApproverDtoFamilyEnum_lmsPeriodMediaRepresentations;
  @BuiltValueEnumConst(wireName: r'tvet.competency_rules')
  static const WithdrawApproverDtoFamilyEnum tvetPeriodCompetencyRules =
      _$withdrawApproverDtoFamilyEnum_tvetPeriodCompetencyRules;
  @BuiltValueEnumConst(wireName: r'tvet.evidence_invalidation')
  static const WithdrawApproverDtoFamilyEnum tvetPeriodEvidenceInvalidation =
      _$withdrawApproverDtoFamilyEnum_tvetPeriodEvidenceInvalidation;
  @BuiltValueEnumConst(wireName: r'alumni.quiet_hours')
  static const WithdrawApproverDtoFamilyEnum alumniPeriodQuietHours =
      _$withdrawApproverDtoFamilyEnum_alumniPeriodQuietHours;
  @BuiltValueEnumConst(wireName: r'academic.publication_policy')
  static const WithdrawApproverDtoFamilyEnum academicPeriodPublicationPolicy =
      _$withdrawApproverDtoFamilyEnum_academicPeriodPublicationPolicy;
  @BuiltValueEnumConst(wireName: r'academic.assessment_policy')
  static const WithdrawApproverDtoFamilyEnum academicPeriodAssessmentPolicy =
      _$withdrawApproverDtoFamilyEnum_academicPeriodAssessmentPolicy;
  @BuiltValueEnumConst(wireName: r'institution.programme')
  static const WithdrawApproverDtoFamilyEnum institutionPeriodProgramme =
      _$withdrawApproverDtoFamilyEnum_institutionPeriodProgramme;
  @BuiltValueEnumConst(wireName: r'analytics.participation_definition')
  static const WithdrawApproverDtoFamilyEnum
      analyticsPeriodParticipationDefinition =
      _$withdrawApproverDtoFamilyEnum_analyticsPeriodParticipationDefinition;
  @BuiltValueEnumConst(wireName: r'exchange.external_identifiers')
  static const WithdrawApproverDtoFamilyEnum exchangePeriodExternalIdentifiers =
      _$withdrawApproverDtoFamilyEnum_exchangePeriodExternalIdentifiers;
  @BuiltValueEnumConst(wireName: r'staff_department')
  static const WithdrawApproverDtoFamilyEnum staffDepartment =
      _$withdrawApproverDtoFamilyEnum_staffDepartment;
  @BuiltValueEnumConst(wireName: r'staff_subject_assignment')
  static const WithdrawApproverDtoFamilyEnum staffSubjectAssignment =
      _$withdrawApproverDtoFamilyEnum_staffSubjectAssignment;
  @BuiltValueEnumConst(wireName: r'developmental_milestone')
  static const WithdrawApproverDtoFamilyEnum developmentalMilestone =
      _$withdrawApproverDtoFamilyEnum_developmentalMilestone;
  @BuiltValueEnumConst(wireName: r'student-achievement')
  static const WithdrawApproverDtoFamilyEnum studentAchievement =
      _$withdrawApproverDtoFamilyEnum_studentAchievement;
  @BuiltValueEnumConst(wireName: r'student-certificate')
  static const WithdrawApproverDtoFamilyEnum studentCertificate =
      _$withdrawApproverDtoFamilyEnum_studentCertificate;
  @BuiltValueEnumConst(wireName: r'sports-team-membership')
  static const WithdrawApproverDtoFamilyEnum sportsTeamMembership =
      _$withdrawApproverDtoFamilyEnum_sportsTeamMembership;
  @BuiltValueEnumConst(wireName: r'privacy.legal_hold')
  static const WithdrawApproverDtoFamilyEnum privacyPeriodLegalHold =
      _$withdrawApproverDtoFamilyEnum_privacyPeriodLegalHold;
  @BuiltValueEnumConst(wireName: r'academic.subject_catalogue')
  static const WithdrawApproverDtoFamilyEnum academicPeriodSubjectCatalogue =
      _$withdrawApproverDtoFamilyEnum_academicPeriodSubjectCatalogue;
  @BuiltValueEnumConst(wireName: r'security.retention_policy')
  static const WithdrawApproverDtoFamilyEnum securityPeriodRetentionPolicy =
      _$withdrawApproverDtoFamilyEnum_securityPeriodRetentionPolicy;
  @BuiltValueEnumConst(wireName: r'operation_evidence_collection')
  static const WithdrawApproverDtoFamilyEnum operationEvidenceCollection =
      _$withdrawApproverDtoFamilyEnum_operationEvidenceCollection;
  @BuiltValueEnumConst(wireName: r'report_card_delivery')
  static const WithdrawApproverDtoFamilyEnum reportCardDelivery =
      _$withdrawApproverDtoFamilyEnum_reportCardDelivery;
  @BuiltValueEnumConst(wireName: r'competency_assessor_qualifications')
  static const WithdrawApproverDtoFamilyEnum competencyAssessorQualifications =
      _$withdrawApproverDtoFamilyEnum_competencyAssessorQualifications;
  @BuiltValueEnumConst(wireName: r'placement_records')
  static const WithdrawApproverDtoFamilyEnum placementRecords =
      _$withdrawApproverDtoFamilyEnum_placementRecords;
  @BuiltValueEnumConst(wireName: r'alumni.directory_disclosure')
  static const WithdrawApproverDtoFamilyEnum alumniPeriodDirectoryDisclosure =
      _$withdrawApproverDtoFamilyEnum_alumniPeriodDirectoryDisclosure;
  @BuiltValueEnumConst(wireName: r'alumni.cost_owner')
  static const WithdrawApproverDtoFamilyEnum alumniPeriodCostOwner =
      _$withdrawApproverDtoFamilyEnum_alumniPeriodCostOwner;
  @BuiltValueEnumConst(wireName: r'METRIC_VALUES')
  static const WithdrawApproverDtoFamilyEnum METRIC_VALUES =
      _$withdrawApproverDtoFamilyEnum_METRIC_VALUES;
  @BuiltValueEnumConst(wireName: r'GEOGRAPHY')
  static const WithdrawApproverDtoFamilyEnum GEOGRAPHY =
      _$withdrawApproverDtoFamilyEnum_GEOGRAPHY;
  @BuiltValueEnumConst(wireName: r'JOURNEY')
  static const WithdrawApproverDtoFamilyEnum JOURNEY =
      _$withdrawApproverDtoFamilyEnum_JOURNEY;
  @BuiltValueEnumConst(wireName: r'WIRE_PREREQUISITE')
  static const WithdrawApproverDtoFamilyEnum WIRE_PREREQUISITE =
      _$withdrawApproverDtoFamilyEnum_WIRE_PREREQUISITE;
  @BuiltValueEnumConst(wireName: r'communication.audience')
  static const WithdrawApproverDtoFamilyEnum communicationPeriodAudience =
      _$withdrawApproverDtoFamilyEnum_communicationPeriodAudience;
  @BuiltValueEnumConst(wireName: r'communication.quiet_hours')
  static const WithdrawApproverDtoFamilyEnum communicationPeriodQuietHours =
      _$withdrawApproverDtoFamilyEnum_communicationPeriodQuietHours;
  @BuiltValueEnumConst(wireName: r'lms.discussion_holds')
  static const WithdrawApproverDtoFamilyEnum lmsPeriodDiscussionHolds =
      _$withdrawApproverDtoFamilyEnum_lmsPeriodDiscussionHolds;
  @BuiltValueEnumConst(wireName: r'lms.discussion_retention')
  static const WithdrawApproverDtoFamilyEnum lmsPeriodDiscussionRetention =
      _$withdrawApproverDtoFamilyEnum_lmsPeriodDiscussionRetention;
  @BuiltValueEnumConst(wireName: r'lms.offline_quiz_proofs')
  static const WithdrawApproverDtoFamilyEnum lmsPeriodOfflineQuizProofs =
      _$withdrawApproverDtoFamilyEnum_lmsPeriodOfflineQuizProofs;
  @BuiltValueEnumConst(wireName: r'attendance_session')
  static const WithdrawApproverDtoFamilyEnum attendanceSession =
      _$withdrawApproverDtoFamilyEnum_attendanceSession;
  @BuiltValueEnumConst(wireName: r'attendance_unit')
  static const WithdrawApproverDtoFamilyEnum attendanceUnit =
      _$withdrawApproverDtoFamilyEnum_attendanceUnit;
  @BuiltValueEnumConst(wireName: r'attendance_qr')
  static const WithdrawApproverDtoFamilyEnum attendanceQr =
      _$withdrawApproverDtoFamilyEnum_attendanceQr;
  @BuiltValueEnumConst(wireName: r'attendance_remark')
  static const WithdrawApproverDtoFamilyEnum attendanceRemark =
      _$withdrawApproverDtoFamilyEnum_attendanceRemark;
  @BuiltValueEnumConst(wireName: r'attendance_capture')
  static const WithdrawApproverDtoFamilyEnum attendanceCapture =
      _$withdrawApproverDtoFamilyEnum_attendanceCapture;
  @BuiltValueEnumConst(wireName: r'attendance_card_revocation')
  static const WithdrawApproverDtoFamilyEnum attendanceCardRevocation =
      _$withdrawApproverDtoFamilyEnum_attendanceCardRevocation;
  @BuiltValueEnumConst(wireName: r'tertiary_attendance_capability_grant')
  static const WithdrawApproverDtoFamilyEnum tertiaryAttendanceCapabilityGrant =
      _$withdrawApproverDtoFamilyEnum_tertiaryAttendanceCapabilityGrant;
  @BuiltValueEnumConst(wireName: r'tertiary_attendance_rule')
  static const WithdrawApproverDtoFamilyEnum tertiaryAttendanceRule =
      _$withdrawApproverDtoFamilyEnum_tertiaryAttendanceRule;
  @BuiltValueEnumConst(wireName: r'quiz.policy')
  static const WithdrawApproverDtoFamilyEnum quizPeriodPolicy =
      _$withdrawApproverDtoFamilyEnum_quizPeriodPolicy;
  @BuiltValueEnumConst(wireName: r'quiz.accommodation')
  static const WithdrawApproverDtoFamilyEnum quizPeriodAccommodation =
      _$withdrawApproverDtoFamilyEnum_quizPeriodAccommodation;
  @BuiltValueEnumConst(wireName: r'FINANCE_SUPPLIER')
  static const WithdrawApproverDtoFamilyEnum FINANCE_SUPPLIER =
      _$withdrawApproverDtoFamilyEnum_FINANCE_SUPPLIER;
  @BuiltValueEnumConst(wireName: r'FINANCE_PURCHASE_ORDER')
  static const WithdrawApproverDtoFamilyEnum FINANCE_PURCHASE_ORDER =
      _$withdrawApproverDtoFamilyEnum_FINANCE_PURCHASE_ORDER;
  @BuiltValueEnumConst(wireName: r'national_exam_result')
  static const WithdrawApproverDtoFamilyEnum nationalExamResult =
      _$withdrawApproverDtoFamilyEnum_nationalExamResult;
  @BuiltValueEnumConst(wireName: r'evidence_hold')
  static const WithdrawApproverDtoFamilyEnum evidenceHold =
      _$withdrawApproverDtoFamilyEnum_evidenceHold;
  @BuiltValueEnumConst(wireName: r'employment.assignments')
  static const WithdrawApproverDtoFamilyEnum employmentPeriodAssignments =
      _$withdrawApproverDtoFamilyEnum_employmentPeriodAssignments;
  @BuiltValueEnumConst(wireName: r'university.research_ethics_approval')
  static const WithdrawApproverDtoFamilyEnum
      universityPeriodResearchEthicsApproval =
      _$withdrawApproverDtoFamilyEnum_universityPeriodResearchEthicsApproval;
  @BuiltValueEnumConst(wireName: r'university.research_supervisor_assignment')
  static const WithdrawApproverDtoFamilyEnum
      universityPeriodResearchSupervisorAssignment =
      _$withdrawApproverDtoFamilyEnum_universityPeriodResearchSupervisorAssignment;
  @BuiltValueEnumConst(wireName: r'university.research_examiner_appointment')
  static const WithdrawApproverDtoFamilyEnum
      universityPeriodResearchExaminerAppointment =
      _$withdrawApproverDtoFamilyEnum_universityPeriodResearchExaminerAppointment;
  @BuiltValueEnumConst(wireName: r'university.research_result_issue')
  static const WithdrawApproverDtoFamilyEnum
      universityPeriodResearchResultIssue =
      _$withdrawApproverDtoFamilyEnum_universityPeriodResearchResultIssue;
  @BuiltValueEnumConst(wireName: r'university.research_data_grant_issue')
  static const WithdrawApproverDtoFamilyEnum
      universityPeriodResearchDataGrantIssue =
      _$withdrawApproverDtoFamilyEnum_universityPeriodResearchDataGrantIssue;
  @BuiltValueEnumConst(wireName: r'cohort_section_link')
  static const WithdrawApproverDtoFamilyEnum cohortSectionLink =
      _$withdrawApproverDtoFamilyEnum_cohortSectionLink;
  @BuiltValueEnumConst(wireName: r'decision_vocabularies')
  static const WithdrawApproverDtoFamilyEnum decisionVocabularies =
      _$withdrawApproverDtoFamilyEnum_decisionVocabularies;
  @BuiltValueEnumConst(wireName: r'examiner_rules')
  static const WithdrawApproverDtoFamilyEnum examinerRules =
      _$withdrawApproverDtoFamilyEnum_examinerRules;
  @BuiltValueEnumConst(wireName: r'supervision_rules')
  static const WithdrawApproverDtoFamilyEnum supervisionRules =
      _$withdrawApproverDtoFamilyEnum_supervisionRules;
  @BuiltValueEnumConst(wireName: r'capstone_rules')
  static const WithdrawApproverDtoFamilyEnum capstoneRules =
      _$withdrawApproverDtoFamilyEnum_capstoneRules;
  @BuiltValueEnumConst(wireName: r'guardian_review')
  static const WithdrawApproverDtoFamilyEnum guardianReview =
      _$withdrawApproverDtoFamilyEnum_guardianReview;

  static Serializer<WithdrawApproverDtoFamilyEnum> get serializer =>
      _$withdrawApproverDtoFamilyEnumSerializer;

  const WithdrawApproverDtoFamilyEnum._(String name) : super(name);

  static BuiltSet<WithdrawApproverDtoFamilyEnum> get values =>
      _$withdrawApproverDtoFamilyEnumValues;
  static WithdrawApproverDtoFamilyEnum valueOf(String name) =>
      _$withdrawApproverDtoFamilyEnumValueOf(name);
}
