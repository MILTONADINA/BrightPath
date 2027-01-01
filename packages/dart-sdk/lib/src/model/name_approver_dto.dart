//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'name_approver_dto.g.dart';

/// NameApproverDto
///
/// Properties:
/// * [intentId] - Applied once per school
/// * [family]
/// * [personId] - Never the caller
/// * [effectiveFrom] - Omit to start now, by the database clock
/// * [effectiveTo]
/// * [reason]
/// * [supersedesId] - The nomination of the same person this one corrects
@BuiltValue()
abstract class NameApproverDto
    implements Built<NameApproverDto, NameApproverDtoBuilder> {
  /// Applied once per school
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'family')
  NameApproverDtoFamilyEnum get family;
  // enum familyEnum {  admissions.evidence_criteria,  admissions.offer_terms,  admissions.expiry,  admissions.capacity,  progression.policy,  conduct.purpose_grants,  conduct.safety_appointments,  conduct.retention_appointments,  university.research_panels,  university.research_catalogue,  university.research_capabilities,  university.research_progress,  university.research_submission,  university.research_ethics,  university.research_examination,  university.research_awards,  university.exam_moderation,  university.exam_results,  university.exam_progression,  university.exam_classification,  university.qualification_verification,  university.provider_admission,  university.prior_achievement,  university.waivers,  university.conflict_clearance,  boarding.placement_assignments,  boarding.welfare_assignments,  security.round_assignments,  security.entry_procedures,  security.work_order_types,  security.facility_safety,  access.duty_conflicts,  lms.external_resources,  lms.guardian_access,  lms.accommodations,  lms.discussion_policy,  lms.completion_evidence,  lms.transfer_limits,  lms.measurement_evidence,  lms.media_representations,  tvet.competency_rules,  tvet.evidence_invalidation,  alumni.quiet_hours,  academic.publication_policy,  academic.assessment_policy,  institution.programme,  analytics.participation_definition,  exchange.external_identifiers,  staff_department,  staff_subject_assignment,  developmental_milestone,  student-achievement,  student-certificate,  sports-team-membership,  privacy.legal_hold,  academic.subject_catalogue,  security.retention_policy,  operation_evidence_collection,  report_card_delivery,  competency_assessor_qualifications,  placement_records,  alumni.directory_disclosure,  alumni.cost_owner,  METRIC_VALUES,  GEOGRAPHY,  JOURNEY,  WIRE_PREREQUISITE,  communication.audience,  communication.quiet_hours,  lms.discussion_holds,  lms.discussion_retention,  lms.offline_quiz_proofs,  attendance_session,  attendance_unit,  attendance_qr,  attendance_remark,  attendance_capture,  attendance_card_revocation,  tertiary_attendance_capability_grant,  tertiary_attendance_rule,  quiz.policy,  quiz.accommodation,  FINANCE_SUPPLIER,  FINANCE_PURCHASE_ORDER,  national_exam_result,  evidence_hold,  employment.assignments,  university.research_ethics_approval,  university.research_supervisor_assignment,  university.research_examiner_appointment,  university.research_result_issue,  university.research_data_grant_issue,  cohort_section_link,  decision_vocabularies,  examiner_rules,  supervision_rules,  capstone_rules,  guardian_review,  };

  /// Never the caller
  @BuiltValueField(wireName: r'person_id')
  String get personId;

  /// Omit to start now, by the database clock
  @BuiltValueField(wireName: r'effective_from')
  DateTime? get effectiveFrom;

  @BuiltValueField(wireName: r'effective_to')
  DateTime get effectiveTo;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// The nomination of the same person this one corrects
  @BuiltValueField(wireName: r'supersedes_id')
  String? get supersedesId;

  NameApproverDto._();

  factory NameApproverDto([void updates(NameApproverDtoBuilder b)]) =
      _$NameApproverDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(NameApproverDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<NameApproverDto> get serializer =>
      _$NameApproverDtoSerializer();
}

class _$NameApproverDtoSerializer
    implements PrimitiveSerializer<NameApproverDto> {
  @override
  final Iterable<Type> types = const [NameApproverDto, _$NameApproverDto];

  @override
  final String wireName = r'NameApproverDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    NameApproverDto object, {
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
      specifiedType: const FullType(NameApproverDtoFamilyEnum),
    );
    yield r'person_id';
    yield serializers.serialize(
      object.personId,
      specifiedType: const FullType(String),
    );
    if (object.effectiveFrom != null) {
      yield r'effective_from';
      yield serializers.serialize(
        object.effectiveFrom,
        specifiedType: const FullType(DateTime),
      );
    }
    yield r'effective_to';
    yield serializers.serialize(
      object.effectiveTo,
      specifiedType: const FullType(DateTime),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    if (object.supersedesId != null) {
      yield r'supersedes_id';
      yield serializers.serialize(
        object.supersedesId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    NameApproverDto object, {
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
    required NameApproverDtoBuilder result,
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
            specifiedType: const FullType(NameApproverDtoFamilyEnum),
          ) as NameApproverDtoFamilyEnum;
          result.family = valueDes;
          break;
        case r'person_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.personId = valueDes;
          break;
        case r'effective_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveFrom = valueDes;
          break;
        case r'effective_to':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveTo = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'supersedes_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.supersedesId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  NameApproverDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = NameApproverDtoBuilder();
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

class NameApproverDtoFamilyEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'admissions.evidence_criteria')
  static const NameApproverDtoFamilyEnum admissionsPeriodEvidenceCriteria =
      _$nameApproverDtoFamilyEnum_admissionsPeriodEvidenceCriteria;
  @BuiltValueEnumConst(wireName: r'admissions.offer_terms')
  static const NameApproverDtoFamilyEnum admissionsPeriodOfferTerms =
      _$nameApproverDtoFamilyEnum_admissionsPeriodOfferTerms;
  @BuiltValueEnumConst(wireName: r'admissions.expiry')
  static const NameApproverDtoFamilyEnum admissionsPeriodExpiry =
      _$nameApproverDtoFamilyEnum_admissionsPeriodExpiry;
  @BuiltValueEnumConst(wireName: r'admissions.capacity')
  static const NameApproverDtoFamilyEnum admissionsPeriodCapacity =
      _$nameApproverDtoFamilyEnum_admissionsPeriodCapacity;
  @BuiltValueEnumConst(wireName: r'progression.policy')
  static const NameApproverDtoFamilyEnum progressionPeriodPolicy =
      _$nameApproverDtoFamilyEnum_progressionPeriodPolicy;
  @BuiltValueEnumConst(wireName: r'conduct.purpose_grants')
  static const NameApproverDtoFamilyEnum conductPeriodPurposeGrants =
      _$nameApproverDtoFamilyEnum_conductPeriodPurposeGrants;
  @BuiltValueEnumConst(wireName: r'conduct.safety_appointments')
  static const NameApproverDtoFamilyEnum conductPeriodSafetyAppointments =
      _$nameApproverDtoFamilyEnum_conductPeriodSafetyAppointments;
  @BuiltValueEnumConst(wireName: r'conduct.retention_appointments')
  static const NameApproverDtoFamilyEnum conductPeriodRetentionAppointments =
      _$nameApproverDtoFamilyEnum_conductPeriodRetentionAppointments;
  @BuiltValueEnumConst(wireName: r'university.research_panels')
  static const NameApproverDtoFamilyEnum universityPeriodResearchPanels =
      _$nameApproverDtoFamilyEnum_universityPeriodResearchPanels;
  @BuiltValueEnumConst(wireName: r'university.research_catalogue')
  static const NameApproverDtoFamilyEnum universityPeriodResearchCatalogue =
      _$nameApproverDtoFamilyEnum_universityPeriodResearchCatalogue;
  @BuiltValueEnumConst(wireName: r'university.research_capabilities')
  static const NameApproverDtoFamilyEnum universityPeriodResearchCapabilities =
      _$nameApproverDtoFamilyEnum_universityPeriodResearchCapabilities;
  @BuiltValueEnumConst(wireName: r'university.research_progress')
  static const NameApproverDtoFamilyEnum universityPeriodResearchProgress =
      _$nameApproverDtoFamilyEnum_universityPeriodResearchProgress;
  @BuiltValueEnumConst(wireName: r'university.research_submission')
  static const NameApproverDtoFamilyEnum universityPeriodResearchSubmission =
      _$nameApproverDtoFamilyEnum_universityPeriodResearchSubmission;
  @BuiltValueEnumConst(wireName: r'university.research_ethics')
  static const NameApproverDtoFamilyEnum universityPeriodResearchEthics =
      _$nameApproverDtoFamilyEnum_universityPeriodResearchEthics;
  @BuiltValueEnumConst(wireName: r'university.research_examination')
  static const NameApproverDtoFamilyEnum universityPeriodResearchExamination =
      _$nameApproverDtoFamilyEnum_universityPeriodResearchExamination;
  @BuiltValueEnumConst(wireName: r'university.research_awards')
  static const NameApproverDtoFamilyEnum universityPeriodResearchAwards =
      _$nameApproverDtoFamilyEnum_universityPeriodResearchAwards;
  @BuiltValueEnumConst(wireName: r'university.exam_moderation')
  static const NameApproverDtoFamilyEnum universityPeriodExamModeration =
      _$nameApproverDtoFamilyEnum_universityPeriodExamModeration;
  @BuiltValueEnumConst(wireName: r'university.exam_results')
  static const NameApproverDtoFamilyEnum universityPeriodExamResults =
      _$nameApproverDtoFamilyEnum_universityPeriodExamResults;
  @BuiltValueEnumConst(wireName: r'university.exam_progression')
  static const NameApproverDtoFamilyEnum universityPeriodExamProgression =
      _$nameApproverDtoFamilyEnum_universityPeriodExamProgression;
  @BuiltValueEnumConst(wireName: r'university.exam_classification')
  static const NameApproverDtoFamilyEnum universityPeriodExamClassification =
      _$nameApproverDtoFamilyEnum_universityPeriodExamClassification;
  @BuiltValueEnumConst(wireName: r'university.qualification_verification')
  static const NameApproverDtoFamilyEnum
      universityPeriodQualificationVerification =
      _$nameApproverDtoFamilyEnum_universityPeriodQualificationVerification;
  @BuiltValueEnumConst(wireName: r'university.provider_admission')
  static const NameApproverDtoFamilyEnum universityPeriodProviderAdmission =
      _$nameApproverDtoFamilyEnum_universityPeriodProviderAdmission;
  @BuiltValueEnumConst(wireName: r'university.prior_achievement')
  static const NameApproverDtoFamilyEnum universityPeriodPriorAchievement =
      _$nameApproverDtoFamilyEnum_universityPeriodPriorAchievement;
  @BuiltValueEnumConst(wireName: r'university.waivers')
  static const NameApproverDtoFamilyEnum universityPeriodWaivers =
      _$nameApproverDtoFamilyEnum_universityPeriodWaivers;
  @BuiltValueEnumConst(wireName: r'university.conflict_clearance')
  static const NameApproverDtoFamilyEnum universityPeriodConflictClearance =
      _$nameApproverDtoFamilyEnum_universityPeriodConflictClearance;
  @BuiltValueEnumConst(wireName: r'boarding.placement_assignments')
  static const NameApproverDtoFamilyEnum boardingPeriodPlacementAssignments =
      _$nameApproverDtoFamilyEnum_boardingPeriodPlacementAssignments;
  @BuiltValueEnumConst(wireName: r'boarding.welfare_assignments')
  static const NameApproverDtoFamilyEnum boardingPeriodWelfareAssignments =
      _$nameApproverDtoFamilyEnum_boardingPeriodWelfareAssignments;
  @BuiltValueEnumConst(wireName: r'security.round_assignments')
  static const NameApproverDtoFamilyEnum securityPeriodRoundAssignments =
      _$nameApproverDtoFamilyEnum_securityPeriodRoundAssignments;
  @BuiltValueEnumConst(wireName: r'security.entry_procedures')
  static const NameApproverDtoFamilyEnum securityPeriodEntryProcedures =
      _$nameApproverDtoFamilyEnum_securityPeriodEntryProcedures;
  @BuiltValueEnumConst(wireName: r'security.work_order_types')
  static const NameApproverDtoFamilyEnum securityPeriodWorkOrderTypes =
      _$nameApproverDtoFamilyEnum_securityPeriodWorkOrderTypes;
  @BuiltValueEnumConst(wireName: r'security.facility_safety')
  static const NameApproverDtoFamilyEnum securityPeriodFacilitySafety =
      _$nameApproverDtoFamilyEnum_securityPeriodFacilitySafety;
  @BuiltValueEnumConst(wireName: r'access.duty_conflicts')
  static const NameApproverDtoFamilyEnum accessPeriodDutyConflicts =
      _$nameApproverDtoFamilyEnum_accessPeriodDutyConflicts;
  @BuiltValueEnumConst(wireName: r'lms.external_resources')
  static const NameApproverDtoFamilyEnum lmsPeriodExternalResources =
      _$nameApproverDtoFamilyEnum_lmsPeriodExternalResources;
  @BuiltValueEnumConst(wireName: r'lms.guardian_access')
  static const NameApproverDtoFamilyEnum lmsPeriodGuardianAccess =
      _$nameApproverDtoFamilyEnum_lmsPeriodGuardianAccess;
  @BuiltValueEnumConst(wireName: r'lms.accommodations')
  static const NameApproverDtoFamilyEnum lmsPeriodAccommodations =
      _$nameApproverDtoFamilyEnum_lmsPeriodAccommodations;
  @BuiltValueEnumConst(wireName: r'lms.discussion_policy')
  static const NameApproverDtoFamilyEnum lmsPeriodDiscussionPolicy =
      _$nameApproverDtoFamilyEnum_lmsPeriodDiscussionPolicy;
  @BuiltValueEnumConst(wireName: r'lms.completion_evidence')
  static const NameApproverDtoFamilyEnum lmsPeriodCompletionEvidence =
      _$nameApproverDtoFamilyEnum_lmsPeriodCompletionEvidence;
  @BuiltValueEnumConst(wireName: r'lms.transfer_limits')
  static const NameApproverDtoFamilyEnum lmsPeriodTransferLimits =
      _$nameApproverDtoFamilyEnum_lmsPeriodTransferLimits;
  @BuiltValueEnumConst(wireName: r'lms.measurement_evidence')
  static const NameApproverDtoFamilyEnum lmsPeriodMeasurementEvidence =
      _$nameApproverDtoFamilyEnum_lmsPeriodMeasurementEvidence;
  @BuiltValueEnumConst(wireName: r'lms.media_representations')
  static const NameApproverDtoFamilyEnum lmsPeriodMediaRepresentations =
      _$nameApproverDtoFamilyEnum_lmsPeriodMediaRepresentations;
  @BuiltValueEnumConst(wireName: r'tvet.competency_rules')
  static const NameApproverDtoFamilyEnum tvetPeriodCompetencyRules =
      _$nameApproverDtoFamilyEnum_tvetPeriodCompetencyRules;
  @BuiltValueEnumConst(wireName: r'tvet.evidence_invalidation')
  static const NameApproverDtoFamilyEnum tvetPeriodEvidenceInvalidation =
      _$nameApproverDtoFamilyEnum_tvetPeriodEvidenceInvalidation;
  @BuiltValueEnumConst(wireName: r'alumni.quiet_hours')
  static const NameApproverDtoFamilyEnum alumniPeriodQuietHours =
      _$nameApproverDtoFamilyEnum_alumniPeriodQuietHours;
  @BuiltValueEnumConst(wireName: r'academic.publication_policy')
  static const NameApproverDtoFamilyEnum academicPeriodPublicationPolicy =
      _$nameApproverDtoFamilyEnum_academicPeriodPublicationPolicy;
  @BuiltValueEnumConst(wireName: r'academic.assessment_policy')
  static const NameApproverDtoFamilyEnum academicPeriodAssessmentPolicy =
      _$nameApproverDtoFamilyEnum_academicPeriodAssessmentPolicy;
  @BuiltValueEnumConst(wireName: r'institution.programme')
  static const NameApproverDtoFamilyEnum institutionPeriodProgramme =
      _$nameApproverDtoFamilyEnum_institutionPeriodProgramme;
  @BuiltValueEnumConst(wireName: r'analytics.participation_definition')
  static const NameApproverDtoFamilyEnum
      analyticsPeriodParticipationDefinition =
      _$nameApproverDtoFamilyEnum_analyticsPeriodParticipationDefinition;
  @BuiltValueEnumConst(wireName: r'exchange.external_identifiers')
  static const NameApproverDtoFamilyEnum exchangePeriodExternalIdentifiers =
      _$nameApproverDtoFamilyEnum_exchangePeriodExternalIdentifiers;
  @BuiltValueEnumConst(wireName: r'staff_department')
  static const NameApproverDtoFamilyEnum staffDepartment =
      _$nameApproverDtoFamilyEnum_staffDepartment;
  @BuiltValueEnumConst(wireName: r'staff_subject_assignment')
  static const NameApproverDtoFamilyEnum staffSubjectAssignment =
      _$nameApproverDtoFamilyEnum_staffSubjectAssignment;
  @BuiltValueEnumConst(wireName: r'developmental_milestone')
  static const NameApproverDtoFamilyEnum developmentalMilestone =
      _$nameApproverDtoFamilyEnum_developmentalMilestone;
  @BuiltValueEnumConst(wireName: r'student-achievement')
  static const NameApproverDtoFamilyEnum studentAchievement =
      _$nameApproverDtoFamilyEnum_studentAchievement;
  @BuiltValueEnumConst(wireName: r'student-certificate')
  static const NameApproverDtoFamilyEnum studentCertificate =
      _$nameApproverDtoFamilyEnum_studentCertificate;
  @BuiltValueEnumConst(wireName: r'sports-team-membership')
  static const NameApproverDtoFamilyEnum sportsTeamMembership =
      _$nameApproverDtoFamilyEnum_sportsTeamMembership;
  @BuiltValueEnumConst(wireName: r'privacy.legal_hold')
  static const NameApproverDtoFamilyEnum privacyPeriodLegalHold =
      _$nameApproverDtoFamilyEnum_privacyPeriodLegalHold;
  @BuiltValueEnumConst(wireName: r'academic.subject_catalogue')
  static const NameApproverDtoFamilyEnum academicPeriodSubjectCatalogue =
      _$nameApproverDtoFamilyEnum_academicPeriodSubjectCatalogue;
  @BuiltValueEnumConst(wireName: r'security.retention_policy')
  static const NameApproverDtoFamilyEnum securityPeriodRetentionPolicy =
      _$nameApproverDtoFamilyEnum_securityPeriodRetentionPolicy;
  @BuiltValueEnumConst(wireName: r'operation_evidence_collection')
  static const NameApproverDtoFamilyEnum operationEvidenceCollection =
      _$nameApproverDtoFamilyEnum_operationEvidenceCollection;
  @BuiltValueEnumConst(wireName: r'report_card_delivery')
  static const NameApproverDtoFamilyEnum reportCardDelivery =
      _$nameApproverDtoFamilyEnum_reportCardDelivery;
  @BuiltValueEnumConst(wireName: r'competency_assessor_qualifications')
  static const NameApproverDtoFamilyEnum competencyAssessorQualifications =
      _$nameApproverDtoFamilyEnum_competencyAssessorQualifications;
  @BuiltValueEnumConst(wireName: r'placement_records')
  static const NameApproverDtoFamilyEnum placementRecords =
      _$nameApproverDtoFamilyEnum_placementRecords;
  @BuiltValueEnumConst(wireName: r'alumni.directory_disclosure')
  static const NameApproverDtoFamilyEnum alumniPeriodDirectoryDisclosure =
      _$nameApproverDtoFamilyEnum_alumniPeriodDirectoryDisclosure;
  @BuiltValueEnumConst(wireName: r'alumni.cost_owner')
  static const NameApproverDtoFamilyEnum alumniPeriodCostOwner =
      _$nameApproverDtoFamilyEnum_alumniPeriodCostOwner;
  @BuiltValueEnumConst(wireName: r'METRIC_VALUES')
  static const NameApproverDtoFamilyEnum METRIC_VALUES =
      _$nameApproverDtoFamilyEnum_METRIC_VALUES;
  @BuiltValueEnumConst(wireName: r'GEOGRAPHY')
  static const NameApproverDtoFamilyEnum GEOGRAPHY =
      _$nameApproverDtoFamilyEnum_GEOGRAPHY;
  @BuiltValueEnumConst(wireName: r'JOURNEY')
  static const NameApproverDtoFamilyEnum JOURNEY =
      _$nameApproverDtoFamilyEnum_JOURNEY;
  @BuiltValueEnumConst(wireName: r'WIRE_PREREQUISITE')
  static const NameApproverDtoFamilyEnum WIRE_PREREQUISITE =
      _$nameApproverDtoFamilyEnum_WIRE_PREREQUISITE;
  @BuiltValueEnumConst(wireName: r'communication.audience')
  static const NameApproverDtoFamilyEnum communicationPeriodAudience =
      _$nameApproverDtoFamilyEnum_communicationPeriodAudience;
  @BuiltValueEnumConst(wireName: r'communication.quiet_hours')
  static const NameApproverDtoFamilyEnum communicationPeriodQuietHours =
      _$nameApproverDtoFamilyEnum_communicationPeriodQuietHours;
  @BuiltValueEnumConst(wireName: r'lms.discussion_holds')
  static const NameApproverDtoFamilyEnum lmsPeriodDiscussionHolds =
      _$nameApproverDtoFamilyEnum_lmsPeriodDiscussionHolds;
  @BuiltValueEnumConst(wireName: r'lms.discussion_retention')
  static const NameApproverDtoFamilyEnum lmsPeriodDiscussionRetention =
      _$nameApproverDtoFamilyEnum_lmsPeriodDiscussionRetention;
  @BuiltValueEnumConst(wireName: r'lms.offline_quiz_proofs')
  static const NameApproverDtoFamilyEnum lmsPeriodOfflineQuizProofs =
      _$nameApproverDtoFamilyEnum_lmsPeriodOfflineQuizProofs;
  @BuiltValueEnumConst(wireName: r'attendance_session')
  static const NameApproverDtoFamilyEnum attendanceSession =
      _$nameApproverDtoFamilyEnum_attendanceSession;
  @BuiltValueEnumConst(wireName: r'attendance_unit')
  static const NameApproverDtoFamilyEnum attendanceUnit =
      _$nameApproverDtoFamilyEnum_attendanceUnit;
  @BuiltValueEnumConst(wireName: r'attendance_qr')
  static const NameApproverDtoFamilyEnum attendanceQr =
      _$nameApproverDtoFamilyEnum_attendanceQr;
  @BuiltValueEnumConst(wireName: r'attendance_remark')
  static const NameApproverDtoFamilyEnum attendanceRemark =
      _$nameApproverDtoFamilyEnum_attendanceRemark;
  @BuiltValueEnumConst(wireName: r'attendance_capture')
  static const NameApproverDtoFamilyEnum attendanceCapture =
      _$nameApproverDtoFamilyEnum_attendanceCapture;
  @BuiltValueEnumConst(wireName: r'attendance_card_revocation')
  static const NameApproverDtoFamilyEnum attendanceCardRevocation =
      _$nameApproverDtoFamilyEnum_attendanceCardRevocation;
  @BuiltValueEnumConst(wireName: r'tertiary_attendance_capability_grant')
  static const NameApproverDtoFamilyEnum tertiaryAttendanceCapabilityGrant =
      _$nameApproverDtoFamilyEnum_tertiaryAttendanceCapabilityGrant;
  @BuiltValueEnumConst(wireName: r'tertiary_attendance_rule')
  static const NameApproverDtoFamilyEnum tertiaryAttendanceRule =
      _$nameApproverDtoFamilyEnum_tertiaryAttendanceRule;
  @BuiltValueEnumConst(wireName: r'quiz.policy')
  static const NameApproverDtoFamilyEnum quizPeriodPolicy =
      _$nameApproverDtoFamilyEnum_quizPeriodPolicy;
  @BuiltValueEnumConst(wireName: r'quiz.accommodation')
  static const NameApproverDtoFamilyEnum quizPeriodAccommodation =
      _$nameApproverDtoFamilyEnum_quizPeriodAccommodation;
  @BuiltValueEnumConst(wireName: r'FINANCE_SUPPLIER')
  static const NameApproverDtoFamilyEnum FINANCE_SUPPLIER =
      _$nameApproverDtoFamilyEnum_FINANCE_SUPPLIER;
  @BuiltValueEnumConst(wireName: r'FINANCE_PURCHASE_ORDER')
  static const NameApproverDtoFamilyEnum FINANCE_PURCHASE_ORDER =
      _$nameApproverDtoFamilyEnum_FINANCE_PURCHASE_ORDER;
  @BuiltValueEnumConst(wireName: r'national_exam_result')
  static const NameApproverDtoFamilyEnum nationalExamResult =
      _$nameApproverDtoFamilyEnum_nationalExamResult;
  @BuiltValueEnumConst(wireName: r'evidence_hold')
  static const NameApproverDtoFamilyEnum evidenceHold =
      _$nameApproverDtoFamilyEnum_evidenceHold;
  @BuiltValueEnumConst(wireName: r'employment.assignments')
  static const NameApproverDtoFamilyEnum employmentPeriodAssignments =
      _$nameApproverDtoFamilyEnum_employmentPeriodAssignments;
  @BuiltValueEnumConst(wireName: r'university.research_ethics_approval')
  static const NameApproverDtoFamilyEnum
      universityPeriodResearchEthicsApproval =
      _$nameApproverDtoFamilyEnum_universityPeriodResearchEthicsApproval;
  @BuiltValueEnumConst(wireName: r'university.research_supervisor_assignment')
  static const NameApproverDtoFamilyEnum
      universityPeriodResearchSupervisorAssignment =
      _$nameApproverDtoFamilyEnum_universityPeriodResearchSupervisorAssignment;
  @BuiltValueEnumConst(wireName: r'university.research_examiner_appointment')
  static const NameApproverDtoFamilyEnum
      universityPeriodResearchExaminerAppointment =
      _$nameApproverDtoFamilyEnum_universityPeriodResearchExaminerAppointment;
  @BuiltValueEnumConst(wireName: r'university.research_result_issue')
  static const NameApproverDtoFamilyEnum universityPeriodResearchResultIssue =
      _$nameApproverDtoFamilyEnum_universityPeriodResearchResultIssue;
  @BuiltValueEnumConst(wireName: r'university.research_data_grant_issue')
  static const NameApproverDtoFamilyEnum
      universityPeriodResearchDataGrantIssue =
      _$nameApproverDtoFamilyEnum_universityPeriodResearchDataGrantIssue;
  @BuiltValueEnumConst(wireName: r'cohort_section_link')
  static const NameApproverDtoFamilyEnum cohortSectionLink =
      _$nameApproverDtoFamilyEnum_cohortSectionLink;
  @BuiltValueEnumConst(wireName: r'decision_vocabularies')
  static const NameApproverDtoFamilyEnum decisionVocabularies =
      _$nameApproverDtoFamilyEnum_decisionVocabularies;
  @BuiltValueEnumConst(wireName: r'examiner_rules')
  static const NameApproverDtoFamilyEnum examinerRules =
      _$nameApproverDtoFamilyEnum_examinerRules;
  @BuiltValueEnumConst(wireName: r'supervision_rules')
  static const NameApproverDtoFamilyEnum supervisionRules =
      _$nameApproverDtoFamilyEnum_supervisionRules;
  @BuiltValueEnumConst(wireName: r'capstone_rules')
  static const NameApproverDtoFamilyEnum capstoneRules =
      _$nameApproverDtoFamilyEnum_capstoneRules;
  @BuiltValueEnumConst(wireName: r'guardian_review')
  static const NameApproverDtoFamilyEnum guardianReview =
      _$nameApproverDtoFamilyEnum_guardianReview;

  static Serializer<NameApproverDtoFamilyEnum> get serializer =>
      _$nameApproverDtoFamilyEnumSerializer;

  const NameApproverDtoFamilyEnum._(String name) : super(name);

  static BuiltSet<NameApproverDtoFamilyEnum> get values =>
      _$nameApproverDtoFamilyEnumValues;
  static NameApproverDtoFamilyEnum valueOf(String name) =>
      _$nameApproverDtoFamilyEnumValueOf(name);
}
