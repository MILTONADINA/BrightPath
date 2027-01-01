//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/approver_nomination_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'approver_nomination_page_dto.g.dart';

/// ApproverNominationPageDto
///
/// Properties:
/// * [pagination] - Paging mode (API_DESIGN_SPEC §1): each page reflects current authorized state; no snapshot completeness claim
/// * [families] - Every family a school can name an approver for
/// * [items]
/// * [nextCursor]
@BuiltValue()
abstract class ApproverNominationPageDto
    implements
        Built<ApproverNominationPageDto, ApproverNominationPageDtoBuilder> {
  /// Paging mode (API_DESIGN_SPEC §1): each page reflects current authorized state; no snapshot completeness claim
  @BuiltValueField(wireName: r'pagination')
  ApproverNominationPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  /// Every family a school can name an approver for
  @BuiltValueField(wireName: r'families')
  BuiltList<ApproverNominationPageDtoFamiliesEnum> get families;
  // enum familiesEnum {  admissions.evidence_criteria,  admissions.offer_terms,  admissions.expiry,  admissions.capacity,  progression.policy,  conduct.purpose_grants,  conduct.safety_appointments,  conduct.retention_appointments,  university.research_panels,  university.research_catalogue,  university.research_capabilities,  university.research_progress,  university.research_submission,  university.research_ethics,  university.research_examination,  university.research_awards,  university.exam_moderation,  university.exam_results,  university.exam_progression,  university.exam_classification,  university.qualification_verification,  university.provider_admission,  university.prior_achievement,  university.waivers,  university.conflict_clearance,  boarding.placement_assignments,  boarding.welfare_assignments,  security.round_assignments,  security.entry_procedures,  security.work_order_types,  security.facility_safety,  access.duty_conflicts,  lms.external_resources,  lms.guardian_access,  lms.accommodations,  lms.discussion_policy,  lms.completion_evidence,  lms.transfer_limits,  lms.measurement_evidence,  lms.media_representations,  tvet.competency_rules,  tvet.evidence_invalidation,  alumni.quiet_hours,  academic.publication_policy,  academic.assessment_policy,  institution.programme,  analytics.participation_definition,  exchange.external_identifiers,  staff_department,  staff_subject_assignment,  developmental_milestone,  student-achievement,  student-certificate,  sports-team-membership,  privacy.legal_hold,  academic.subject_catalogue,  security.retention_policy,  operation_evidence_collection,  report_card_delivery,  competency_assessor_qualifications,  placement_records,  alumni.directory_disclosure,  alumni.cost_owner,  METRIC_VALUES,  GEOGRAPHY,  JOURNEY,  WIRE_PREREQUISITE,  communication.audience,  communication.quiet_hours,  lms.discussion_holds,  lms.discussion_retention,  lms.offline_quiz_proofs,  attendance_session,  attendance_unit,  attendance_qr,  attendance_remark,  attendance_capture,  attendance_card_revocation,  tertiary_attendance_capability_grant,  tertiary_attendance_rule,  quiz.policy,  quiz.accommodation,  FINANCE_SUPPLIER,  FINANCE_PURCHASE_ORDER,  national_exam_result,  evidence_hold,  employment.assignments,  university.research_ethics_approval,  university.research_supervisor_assignment,  university.research_examiner_appointment,  university.research_result_issue,  university.research_data_grant_issue,  cohort_section_link,  decision_vocabularies,  examiner_rules,  supervision_rules,  capstone_rules,  guardian_review,  };

  @BuiltValueField(wireName: r'items')
  BuiltList<ApproverNominationDto> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  ApproverNominationPageDto._();

  factory ApproverNominationPageDto(
          [void updates(ApproverNominationPageDtoBuilder b)]) =
      _$ApproverNominationPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ApproverNominationPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApproverNominationPageDto> get serializer =>
      _$ApproverNominationPageDtoSerializer();
}

class _$ApproverNominationPageDtoSerializer
    implements PrimitiveSerializer<ApproverNominationPageDto> {
  @override
  final Iterable<Type> types = const [
    ApproverNominationPageDto,
    _$ApproverNominationPageDto
  ];

  @override
  final String wireName = r'ApproverNominationPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApproverNominationPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(ApproverNominationPageDtoPaginationEnum),
    );
    yield r'families';
    yield serializers.serialize(
      object.families,
      specifiedType: const FullType(
          BuiltList, [FullType(ApproverNominationPageDtoFamiliesEnum)]),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType:
          const FullType(BuiltList, [FullType(ApproverNominationDto)]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    ApproverNominationPageDto object, {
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
    required ApproverNominationPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(ApproverNominationPageDtoPaginationEnum),
          ) as ApproverNominationPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'families':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(ApproverNominationPageDtoFamiliesEnum)]),
          ) as BuiltList<ApproverNominationPageDtoFamiliesEnum>;
          result.families.replace(valueDes);
          break;
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(ApproverNominationDto)]),
          ) as BuiltList<ApproverNominationDto>;
          result.items.replace(valueDes);
          break;
        case r'next_cursor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ApproverNominationPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApproverNominationPageDtoBuilder();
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

class ApproverNominationPageDtoPaginationEnum extends EnumClass {
  /// Paging mode (API_DESIGN_SPEC §1): each page reflects current authorized state; no snapshot completeness claim
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const ApproverNominationPageDtoPaginationEnum LIVE_KEYSET =
      _$approverNominationPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<ApproverNominationPageDtoPaginationEnum> get serializer =>
      _$approverNominationPageDtoPaginationEnumSerializer;

  const ApproverNominationPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<ApproverNominationPageDtoPaginationEnum> get values =>
      _$approverNominationPageDtoPaginationEnumValues;
  static ApproverNominationPageDtoPaginationEnum valueOf(String name) =>
      _$approverNominationPageDtoPaginationEnumValueOf(name);
}

class ApproverNominationPageDtoFamiliesEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'admissions.evidence_criteria')
  static const ApproverNominationPageDtoFamiliesEnum
      admissionsPeriodEvidenceCriteria =
      _$approverNominationPageDtoFamiliesEnum_admissionsPeriodEvidenceCriteria;
  @BuiltValueEnumConst(wireName: r'admissions.offer_terms')
  static const ApproverNominationPageDtoFamiliesEnum
      admissionsPeriodOfferTerms =
      _$approverNominationPageDtoFamiliesEnum_admissionsPeriodOfferTerms;
  @BuiltValueEnumConst(wireName: r'admissions.expiry')
  static const ApproverNominationPageDtoFamiliesEnum admissionsPeriodExpiry =
      _$approverNominationPageDtoFamiliesEnum_admissionsPeriodExpiry;
  @BuiltValueEnumConst(wireName: r'admissions.capacity')
  static const ApproverNominationPageDtoFamiliesEnum admissionsPeriodCapacity =
      _$approverNominationPageDtoFamiliesEnum_admissionsPeriodCapacity;
  @BuiltValueEnumConst(wireName: r'progression.policy')
  static const ApproverNominationPageDtoFamiliesEnum progressionPeriodPolicy =
      _$approverNominationPageDtoFamiliesEnum_progressionPeriodPolicy;
  @BuiltValueEnumConst(wireName: r'conduct.purpose_grants')
  static const ApproverNominationPageDtoFamiliesEnum
      conductPeriodPurposeGrants =
      _$approverNominationPageDtoFamiliesEnum_conductPeriodPurposeGrants;
  @BuiltValueEnumConst(wireName: r'conduct.safety_appointments')
  static const ApproverNominationPageDtoFamiliesEnum
      conductPeriodSafetyAppointments =
      _$approverNominationPageDtoFamiliesEnum_conductPeriodSafetyAppointments;
  @BuiltValueEnumConst(wireName: r'conduct.retention_appointments')
  static const ApproverNominationPageDtoFamiliesEnum
      conductPeriodRetentionAppointments =
      _$approverNominationPageDtoFamiliesEnum_conductPeriodRetentionAppointments;
  @BuiltValueEnumConst(wireName: r'university.research_panels')
  static const ApproverNominationPageDtoFamiliesEnum
      universityPeriodResearchPanels =
      _$approverNominationPageDtoFamiliesEnum_universityPeriodResearchPanels;
  @BuiltValueEnumConst(wireName: r'university.research_catalogue')
  static const ApproverNominationPageDtoFamiliesEnum
      universityPeriodResearchCatalogue =
      _$approverNominationPageDtoFamiliesEnum_universityPeriodResearchCatalogue;
  @BuiltValueEnumConst(wireName: r'university.research_capabilities')
  static const ApproverNominationPageDtoFamiliesEnum
      universityPeriodResearchCapabilities =
      _$approverNominationPageDtoFamiliesEnum_universityPeriodResearchCapabilities;
  @BuiltValueEnumConst(wireName: r'university.research_progress')
  static const ApproverNominationPageDtoFamiliesEnum
      universityPeriodResearchProgress =
      _$approverNominationPageDtoFamiliesEnum_universityPeriodResearchProgress;
  @BuiltValueEnumConst(wireName: r'university.research_submission')
  static const ApproverNominationPageDtoFamiliesEnum
      universityPeriodResearchSubmission =
      _$approverNominationPageDtoFamiliesEnum_universityPeriodResearchSubmission;
  @BuiltValueEnumConst(wireName: r'university.research_ethics')
  static const ApproverNominationPageDtoFamiliesEnum
      universityPeriodResearchEthics =
      _$approverNominationPageDtoFamiliesEnum_universityPeriodResearchEthics;
  @BuiltValueEnumConst(wireName: r'university.research_examination')
  static const ApproverNominationPageDtoFamiliesEnum
      universityPeriodResearchExamination =
      _$approverNominationPageDtoFamiliesEnum_universityPeriodResearchExamination;
  @BuiltValueEnumConst(wireName: r'university.research_awards')
  static const ApproverNominationPageDtoFamiliesEnum
      universityPeriodResearchAwards =
      _$approverNominationPageDtoFamiliesEnum_universityPeriodResearchAwards;
  @BuiltValueEnumConst(wireName: r'university.exam_moderation')
  static const ApproverNominationPageDtoFamiliesEnum
      universityPeriodExamModeration =
      _$approverNominationPageDtoFamiliesEnum_universityPeriodExamModeration;
  @BuiltValueEnumConst(wireName: r'university.exam_results')
  static const ApproverNominationPageDtoFamiliesEnum
      universityPeriodExamResults =
      _$approverNominationPageDtoFamiliesEnum_universityPeriodExamResults;
  @BuiltValueEnumConst(wireName: r'university.exam_progression')
  static const ApproverNominationPageDtoFamiliesEnum
      universityPeriodExamProgression =
      _$approverNominationPageDtoFamiliesEnum_universityPeriodExamProgression;
  @BuiltValueEnumConst(wireName: r'university.exam_classification')
  static const ApproverNominationPageDtoFamiliesEnum
      universityPeriodExamClassification =
      _$approverNominationPageDtoFamiliesEnum_universityPeriodExamClassification;
  @BuiltValueEnumConst(wireName: r'university.qualification_verification')
  static const ApproverNominationPageDtoFamiliesEnum
      universityPeriodQualificationVerification =
      _$approverNominationPageDtoFamiliesEnum_universityPeriodQualificationVerification;
  @BuiltValueEnumConst(wireName: r'university.provider_admission')
  static const ApproverNominationPageDtoFamiliesEnum
      universityPeriodProviderAdmission =
      _$approverNominationPageDtoFamiliesEnum_universityPeriodProviderAdmission;
  @BuiltValueEnumConst(wireName: r'university.prior_achievement')
  static const ApproverNominationPageDtoFamiliesEnum
      universityPeriodPriorAchievement =
      _$approverNominationPageDtoFamiliesEnum_universityPeriodPriorAchievement;
  @BuiltValueEnumConst(wireName: r'university.waivers')
  static const ApproverNominationPageDtoFamiliesEnum universityPeriodWaivers =
      _$approverNominationPageDtoFamiliesEnum_universityPeriodWaivers;
  @BuiltValueEnumConst(wireName: r'university.conflict_clearance')
  static const ApproverNominationPageDtoFamiliesEnum
      universityPeriodConflictClearance =
      _$approverNominationPageDtoFamiliesEnum_universityPeriodConflictClearance;
  @BuiltValueEnumConst(wireName: r'boarding.placement_assignments')
  static const ApproverNominationPageDtoFamiliesEnum
      boardingPeriodPlacementAssignments =
      _$approverNominationPageDtoFamiliesEnum_boardingPeriodPlacementAssignments;
  @BuiltValueEnumConst(wireName: r'boarding.welfare_assignments')
  static const ApproverNominationPageDtoFamiliesEnum
      boardingPeriodWelfareAssignments =
      _$approverNominationPageDtoFamiliesEnum_boardingPeriodWelfareAssignments;
  @BuiltValueEnumConst(wireName: r'security.round_assignments')
  static const ApproverNominationPageDtoFamiliesEnum
      securityPeriodRoundAssignments =
      _$approverNominationPageDtoFamiliesEnum_securityPeriodRoundAssignments;
  @BuiltValueEnumConst(wireName: r'security.entry_procedures')
  static const ApproverNominationPageDtoFamiliesEnum
      securityPeriodEntryProcedures =
      _$approverNominationPageDtoFamiliesEnum_securityPeriodEntryProcedures;
  @BuiltValueEnumConst(wireName: r'security.work_order_types')
  static const ApproverNominationPageDtoFamiliesEnum
      securityPeriodWorkOrderTypes =
      _$approverNominationPageDtoFamiliesEnum_securityPeriodWorkOrderTypes;
  @BuiltValueEnumConst(wireName: r'security.facility_safety')
  static const ApproverNominationPageDtoFamiliesEnum
      securityPeriodFacilitySafety =
      _$approverNominationPageDtoFamiliesEnum_securityPeriodFacilitySafety;
  @BuiltValueEnumConst(wireName: r'access.duty_conflicts')
  static const ApproverNominationPageDtoFamiliesEnum accessPeriodDutyConflicts =
      _$approverNominationPageDtoFamiliesEnum_accessPeriodDutyConflicts;
  @BuiltValueEnumConst(wireName: r'lms.external_resources')
  static const ApproverNominationPageDtoFamiliesEnum
      lmsPeriodExternalResources =
      _$approverNominationPageDtoFamiliesEnum_lmsPeriodExternalResources;
  @BuiltValueEnumConst(wireName: r'lms.guardian_access')
  static const ApproverNominationPageDtoFamiliesEnum lmsPeriodGuardianAccess =
      _$approverNominationPageDtoFamiliesEnum_lmsPeriodGuardianAccess;
  @BuiltValueEnumConst(wireName: r'lms.accommodations')
  static const ApproverNominationPageDtoFamiliesEnum lmsPeriodAccommodations =
      _$approverNominationPageDtoFamiliesEnum_lmsPeriodAccommodations;
  @BuiltValueEnumConst(wireName: r'lms.discussion_policy')
  static const ApproverNominationPageDtoFamiliesEnum lmsPeriodDiscussionPolicy =
      _$approverNominationPageDtoFamiliesEnum_lmsPeriodDiscussionPolicy;
  @BuiltValueEnumConst(wireName: r'lms.completion_evidence')
  static const ApproverNominationPageDtoFamiliesEnum
      lmsPeriodCompletionEvidence =
      _$approverNominationPageDtoFamiliesEnum_lmsPeriodCompletionEvidence;
  @BuiltValueEnumConst(wireName: r'lms.transfer_limits')
  static const ApproverNominationPageDtoFamiliesEnum lmsPeriodTransferLimits =
      _$approverNominationPageDtoFamiliesEnum_lmsPeriodTransferLimits;
  @BuiltValueEnumConst(wireName: r'lms.measurement_evidence')
  static const ApproverNominationPageDtoFamiliesEnum
      lmsPeriodMeasurementEvidence =
      _$approverNominationPageDtoFamiliesEnum_lmsPeriodMeasurementEvidence;
  @BuiltValueEnumConst(wireName: r'lms.media_representations')
  static const ApproverNominationPageDtoFamiliesEnum
      lmsPeriodMediaRepresentations =
      _$approverNominationPageDtoFamiliesEnum_lmsPeriodMediaRepresentations;
  @BuiltValueEnumConst(wireName: r'tvet.competency_rules')
  static const ApproverNominationPageDtoFamiliesEnum tvetPeriodCompetencyRules =
      _$approverNominationPageDtoFamiliesEnum_tvetPeriodCompetencyRules;
  @BuiltValueEnumConst(wireName: r'tvet.evidence_invalidation')
  static const ApproverNominationPageDtoFamiliesEnum
      tvetPeriodEvidenceInvalidation =
      _$approverNominationPageDtoFamiliesEnum_tvetPeriodEvidenceInvalidation;
  @BuiltValueEnumConst(wireName: r'alumni.quiet_hours')
  static const ApproverNominationPageDtoFamiliesEnum alumniPeriodQuietHours =
      _$approverNominationPageDtoFamiliesEnum_alumniPeriodQuietHours;
  @BuiltValueEnumConst(wireName: r'academic.publication_policy')
  static const ApproverNominationPageDtoFamiliesEnum
      academicPeriodPublicationPolicy =
      _$approverNominationPageDtoFamiliesEnum_academicPeriodPublicationPolicy;
  @BuiltValueEnumConst(wireName: r'academic.assessment_policy')
  static const ApproverNominationPageDtoFamiliesEnum
      academicPeriodAssessmentPolicy =
      _$approverNominationPageDtoFamiliesEnum_academicPeriodAssessmentPolicy;
  @BuiltValueEnumConst(wireName: r'institution.programme')
  static const ApproverNominationPageDtoFamiliesEnum
      institutionPeriodProgramme =
      _$approverNominationPageDtoFamiliesEnum_institutionPeriodProgramme;
  @BuiltValueEnumConst(wireName: r'analytics.participation_definition')
  static const ApproverNominationPageDtoFamiliesEnum
      analyticsPeriodParticipationDefinition =
      _$approverNominationPageDtoFamiliesEnum_analyticsPeriodParticipationDefinition;
  @BuiltValueEnumConst(wireName: r'exchange.external_identifiers')
  static const ApproverNominationPageDtoFamiliesEnum
      exchangePeriodExternalIdentifiers =
      _$approverNominationPageDtoFamiliesEnum_exchangePeriodExternalIdentifiers;
  @BuiltValueEnumConst(wireName: r'staff_department')
  static const ApproverNominationPageDtoFamiliesEnum staffDepartment =
      _$approverNominationPageDtoFamiliesEnum_staffDepartment;
  @BuiltValueEnumConst(wireName: r'staff_subject_assignment')
  static const ApproverNominationPageDtoFamiliesEnum staffSubjectAssignment =
      _$approverNominationPageDtoFamiliesEnum_staffSubjectAssignment;
  @BuiltValueEnumConst(wireName: r'developmental_milestone')
  static const ApproverNominationPageDtoFamiliesEnum developmentalMilestone =
      _$approverNominationPageDtoFamiliesEnum_developmentalMilestone;
  @BuiltValueEnumConst(wireName: r'student-achievement')
  static const ApproverNominationPageDtoFamiliesEnum studentAchievement =
      _$approverNominationPageDtoFamiliesEnum_studentAchievement;
  @BuiltValueEnumConst(wireName: r'student-certificate')
  static const ApproverNominationPageDtoFamiliesEnum studentCertificate =
      _$approverNominationPageDtoFamiliesEnum_studentCertificate;
  @BuiltValueEnumConst(wireName: r'sports-team-membership')
  static const ApproverNominationPageDtoFamiliesEnum sportsTeamMembership =
      _$approverNominationPageDtoFamiliesEnum_sportsTeamMembership;
  @BuiltValueEnumConst(wireName: r'privacy.legal_hold')
  static const ApproverNominationPageDtoFamiliesEnum privacyPeriodLegalHold =
      _$approverNominationPageDtoFamiliesEnum_privacyPeriodLegalHold;
  @BuiltValueEnumConst(wireName: r'academic.subject_catalogue')
  static const ApproverNominationPageDtoFamiliesEnum
      academicPeriodSubjectCatalogue =
      _$approverNominationPageDtoFamiliesEnum_academicPeriodSubjectCatalogue;
  @BuiltValueEnumConst(wireName: r'security.retention_policy')
  static const ApproverNominationPageDtoFamiliesEnum
      securityPeriodRetentionPolicy =
      _$approverNominationPageDtoFamiliesEnum_securityPeriodRetentionPolicy;
  @BuiltValueEnumConst(wireName: r'operation_evidence_collection')
  static const ApproverNominationPageDtoFamiliesEnum
      operationEvidenceCollection =
      _$approverNominationPageDtoFamiliesEnum_operationEvidenceCollection;
  @BuiltValueEnumConst(wireName: r'report_card_delivery')
  static const ApproverNominationPageDtoFamiliesEnum reportCardDelivery =
      _$approverNominationPageDtoFamiliesEnum_reportCardDelivery;
  @BuiltValueEnumConst(wireName: r'competency_assessor_qualifications')
  static const ApproverNominationPageDtoFamiliesEnum
      competencyAssessorQualifications =
      _$approverNominationPageDtoFamiliesEnum_competencyAssessorQualifications;
  @BuiltValueEnumConst(wireName: r'placement_records')
  static const ApproverNominationPageDtoFamiliesEnum placementRecords =
      _$approverNominationPageDtoFamiliesEnum_placementRecords;
  @BuiltValueEnumConst(wireName: r'alumni.directory_disclosure')
  static const ApproverNominationPageDtoFamiliesEnum
      alumniPeriodDirectoryDisclosure =
      _$approverNominationPageDtoFamiliesEnum_alumniPeriodDirectoryDisclosure;
  @BuiltValueEnumConst(wireName: r'alumni.cost_owner')
  static const ApproverNominationPageDtoFamiliesEnum alumniPeriodCostOwner =
      _$approverNominationPageDtoFamiliesEnum_alumniPeriodCostOwner;
  @BuiltValueEnumConst(wireName: r'METRIC_VALUES')
  static const ApproverNominationPageDtoFamiliesEnum METRIC_VALUES =
      _$approverNominationPageDtoFamiliesEnum_METRIC_VALUES;
  @BuiltValueEnumConst(wireName: r'GEOGRAPHY')
  static const ApproverNominationPageDtoFamiliesEnum GEOGRAPHY =
      _$approverNominationPageDtoFamiliesEnum_GEOGRAPHY;
  @BuiltValueEnumConst(wireName: r'JOURNEY')
  static const ApproverNominationPageDtoFamiliesEnum JOURNEY =
      _$approverNominationPageDtoFamiliesEnum_JOURNEY;
  @BuiltValueEnumConst(wireName: r'WIRE_PREREQUISITE')
  static const ApproverNominationPageDtoFamiliesEnum WIRE_PREREQUISITE =
      _$approverNominationPageDtoFamiliesEnum_WIRE_PREREQUISITE;
  @BuiltValueEnumConst(wireName: r'communication.audience')
  static const ApproverNominationPageDtoFamiliesEnum
      communicationPeriodAudience =
      _$approverNominationPageDtoFamiliesEnum_communicationPeriodAudience;
  @BuiltValueEnumConst(wireName: r'communication.quiet_hours')
  static const ApproverNominationPageDtoFamiliesEnum
      communicationPeriodQuietHours =
      _$approverNominationPageDtoFamiliesEnum_communicationPeriodQuietHours;
  @BuiltValueEnumConst(wireName: r'lms.discussion_holds')
  static const ApproverNominationPageDtoFamiliesEnum lmsPeriodDiscussionHolds =
      _$approverNominationPageDtoFamiliesEnum_lmsPeriodDiscussionHolds;
  @BuiltValueEnumConst(wireName: r'lms.discussion_retention')
  static const ApproverNominationPageDtoFamiliesEnum
      lmsPeriodDiscussionRetention =
      _$approverNominationPageDtoFamiliesEnum_lmsPeriodDiscussionRetention;
  @BuiltValueEnumConst(wireName: r'lms.offline_quiz_proofs')
  static const ApproverNominationPageDtoFamiliesEnum
      lmsPeriodOfflineQuizProofs =
      _$approverNominationPageDtoFamiliesEnum_lmsPeriodOfflineQuizProofs;
  @BuiltValueEnumConst(wireName: r'attendance_session')
  static const ApproverNominationPageDtoFamiliesEnum attendanceSession =
      _$approverNominationPageDtoFamiliesEnum_attendanceSession;
  @BuiltValueEnumConst(wireName: r'attendance_unit')
  static const ApproverNominationPageDtoFamiliesEnum attendanceUnit =
      _$approverNominationPageDtoFamiliesEnum_attendanceUnit;
  @BuiltValueEnumConst(wireName: r'attendance_qr')
  static const ApproverNominationPageDtoFamiliesEnum attendanceQr =
      _$approverNominationPageDtoFamiliesEnum_attendanceQr;
  @BuiltValueEnumConst(wireName: r'attendance_remark')
  static const ApproverNominationPageDtoFamiliesEnum attendanceRemark =
      _$approverNominationPageDtoFamiliesEnum_attendanceRemark;
  @BuiltValueEnumConst(wireName: r'attendance_capture')
  static const ApproverNominationPageDtoFamiliesEnum attendanceCapture =
      _$approverNominationPageDtoFamiliesEnum_attendanceCapture;
  @BuiltValueEnumConst(wireName: r'attendance_card_revocation')
  static const ApproverNominationPageDtoFamiliesEnum attendanceCardRevocation =
      _$approverNominationPageDtoFamiliesEnum_attendanceCardRevocation;
  @BuiltValueEnumConst(wireName: r'tertiary_attendance_capability_grant')
  static const ApproverNominationPageDtoFamiliesEnum
      tertiaryAttendanceCapabilityGrant =
      _$approverNominationPageDtoFamiliesEnum_tertiaryAttendanceCapabilityGrant;
  @BuiltValueEnumConst(wireName: r'tertiary_attendance_rule')
  static const ApproverNominationPageDtoFamiliesEnum tertiaryAttendanceRule =
      _$approverNominationPageDtoFamiliesEnum_tertiaryAttendanceRule;
  @BuiltValueEnumConst(wireName: r'quiz.policy')
  static const ApproverNominationPageDtoFamiliesEnum quizPeriodPolicy =
      _$approverNominationPageDtoFamiliesEnum_quizPeriodPolicy;
  @BuiltValueEnumConst(wireName: r'quiz.accommodation')
  static const ApproverNominationPageDtoFamiliesEnum quizPeriodAccommodation =
      _$approverNominationPageDtoFamiliesEnum_quizPeriodAccommodation;
  @BuiltValueEnumConst(wireName: r'FINANCE_SUPPLIER')
  static const ApproverNominationPageDtoFamiliesEnum FINANCE_SUPPLIER =
      _$approverNominationPageDtoFamiliesEnum_FINANCE_SUPPLIER;
  @BuiltValueEnumConst(wireName: r'FINANCE_PURCHASE_ORDER')
  static const ApproverNominationPageDtoFamiliesEnum FINANCE_PURCHASE_ORDER =
      _$approverNominationPageDtoFamiliesEnum_FINANCE_PURCHASE_ORDER;
  @BuiltValueEnumConst(wireName: r'national_exam_result')
  static const ApproverNominationPageDtoFamiliesEnum nationalExamResult =
      _$approverNominationPageDtoFamiliesEnum_nationalExamResult;
  @BuiltValueEnumConst(wireName: r'evidence_hold')
  static const ApproverNominationPageDtoFamiliesEnum evidenceHold =
      _$approverNominationPageDtoFamiliesEnum_evidenceHold;
  @BuiltValueEnumConst(wireName: r'employment.assignments')
  static const ApproverNominationPageDtoFamiliesEnum
      employmentPeriodAssignments =
      _$approverNominationPageDtoFamiliesEnum_employmentPeriodAssignments;
  @BuiltValueEnumConst(wireName: r'university.research_ethics_approval')
  static const ApproverNominationPageDtoFamiliesEnum
      universityPeriodResearchEthicsApproval =
      _$approverNominationPageDtoFamiliesEnum_universityPeriodResearchEthicsApproval;
  @BuiltValueEnumConst(wireName: r'university.research_supervisor_assignment')
  static const ApproverNominationPageDtoFamiliesEnum
      universityPeriodResearchSupervisorAssignment =
      _$approverNominationPageDtoFamiliesEnum_universityPeriodResearchSupervisorAssignment;
  @BuiltValueEnumConst(wireName: r'university.research_examiner_appointment')
  static const ApproverNominationPageDtoFamiliesEnum
      universityPeriodResearchExaminerAppointment =
      _$approverNominationPageDtoFamiliesEnum_universityPeriodResearchExaminerAppointment;
  @BuiltValueEnumConst(wireName: r'university.research_result_issue')
  static const ApproverNominationPageDtoFamiliesEnum
      universityPeriodResearchResultIssue =
      _$approverNominationPageDtoFamiliesEnum_universityPeriodResearchResultIssue;
  @BuiltValueEnumConst(wireName: r'university.research_data_grant_issue')
  static const ApproverNominationPageDtoFamiliesEnum
      universityPeriodResearchDataGrantIssue =
      _$approverNominationPageDtoFamiliesEnum_universityPeriodResearchDataGrantIssue;
  @BuiltValueEnumConst(wireName: r'cohort_section_link')
  static const ApproverNominationPageDtoFamiliesEnum cohortSectionLink =
      _$approverNominationPageDtoFamiliesEnum_cohortSectionLink;
  @BuiltValueEnumConst(wireName: r'decision_vocabularies')
  static const ApproverNominationPageDtoFamiliesEnum decisionVocabularies =
      _$approverNominationPageDtoFamiliesEnum_decisionVocabularies;
  @BuiltValueEnumConst(wireName: r'examiner_rules')
  static const ApproverNominationPageDtoFamiliesEnum examinerRules =
      _$approverNominationPageDtoFamiliesEnum_examinerRules;
  @BuiltValueEnumConst(wireName: r'supervision_rules')
  static const ApproverNominationPageDtoFamiliesEnum supervisionRules =
      _$approverNominationPageDtoFamiliesEnum_supervisionRules;
  @BuiltValueEnumConst(wireName: r'capstone_rules')
  static const ApproverNominationPageDtoFamiliesEnum capstoneRules =
      _$approverNominationPageDtoFamiliesEnum_capstoneRules;
  @BuiltValueEnumConst(wireName: r'guardian_review')
  static const ApproverNominationPageDtoFamiliesEnum guardianReview =
      _$approverNominationPageDtoFamiliesEnum_guardianReview;

  static Serializer<ApproverNominationPageDtoFamiliesEnum> get serializer =>
      _$approverNominationPageDtoFamiliesEnumSerializer;

  const ApproverNominationPageDtoFamiliesEnum._(String name) : super(name);

  static BuiltSet<ApproverNominationPageDtoFamiliesEnum> get values =>
      _$approverNominationPageDtoFamiliesEnumValues;
  static ApproverNominationPageDtoFamiliesEnum valueOf(String name) =>
      _$approverNominationPageDtoFamiliesEnumValueOf(name);
}
