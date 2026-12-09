//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/workflow_unapproved_element_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'workflow_admission_view_dto.g.dart';

/// WorkflowAdmissionViewDto
///
/// Properties:
/// * [id]
/// * [organizationId]
/// * [subjectKind]
/// * [declarationId]
/// * [owningRequirementId]
/// * [verdict]
/// * [missingOwningRow]
/// * [unapprovedElements]
/// * [reachable] - Always false: no outcome is reachable from a declaration
/// * [reachabilityReason]
/// * [enabledInProfiles]
/// * [signedDecision]
/// * [contractVersion]
/// * [contractDigest]
/// * [createdAt]
@BuiltValue()
abstract class WorkflowAdmissionViewDto
    implements
        Built<WorkflowAdmissionViewDto, WorkflowAdmissionViewDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'subject_kind')
  WorkflowAdmissionViewDtoSubjectKindEnum get subjectKind;
  // enum subjectKindEnum {  declaration,  contract_entry,  };

  @BuiltValueField(wireName: r'declaration_id')
  String get declarationId;

  @BuiltValueField(wireName: r'owning_requirement_id')
  String? get owningRequirementId;

  @BuiltValueField(wireName: r'verdict')
  WorkflowAdmissionViewDtoVerdictEnum get verdict;
  // enum verdictEnum {  admitted_spec_only,  refused,  };

  @BuiltValueField(wireName: r'missing_owning_row')
  bool get missingOwningRow;

  @BuiltValueField(wireName: r'unapproved_elements')
  BuiltList<WorkflowUnapprovedElementDto> get unapprovedElements;

  /// Always false: no outcome is reachable from a declaration
  @BuiltValueField(wireName: r'reachable')
  bool get reachable;

  @BuiltValueField(wireName: r'reachability_reason')
  WorkflowAdmissionViewDtoReachabilityReasonEnum get reachabilityReason;
  // enum reachabilityReasonEnum {  declaration_refused,  release_authority_unavailable,  no_profile_enables_outcome,  };

  @BuiltValueField(wireName: r'enabled_in_profiles')
  BuiltList<String> get enabledInProfiles;

  @BuiltValueField(wireName: r'signed_decision')
  WorkflowAdmissionViewDtoSignedDecisionEnum get signedDecision;
  // enum signedDecisionEnum {  absent,  };

  @BuiltValueField(wireName: r'contract_version')
  String get contractVersion;

  @BuiltValueField(wireName: r'contract_digest')
  String get contractDigest;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  WorkflowAdmissionViewDto._();

  factory WorkflowAdmissionViewDto([
    void updates(WorkflowAdmissionViewDtoBuilder b),
  ]) = _$WorkflowAdmissionViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WorkflowAdmissionViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WorkflowAdmissionViewDto> get serializer =>
      _$WorkflowAdmissionViewDtoSerializer();
}

class _$WorkflowAdmissionViewDtoSerializer
    implements PrimitiveSerializer<WorkflowAdmissionViewDto> {
  @override
  final Iterable<Type> types = const [
    WorkflowAdmissionViewDto,
    _$WorkflowAdmissionViewDto,
  ];

  @override
  final String wireName = r'WorkflowAdmissionViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WorkflowAdmissionViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'subject_kind';
    yield serializers.serialize(
      object.subjectKind,
      specifiedType: const FullType(WorkflowAdmissionViewDtoSubjectKindEnum),
    );
    yield r'declaration_id';
    yield serializers.serialize(
      object.declarationId,
      specifiedType: const FullType(String),
    );
    yield r'owning_requirement_id';
    yield object.owningRequirementId == null
        ? null
        : serializers.serialize(
            object.owningRequirementId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'verdict';
    yield serializers.serialize(
      object.verdict,
      specifiedType: const FullType(WorkflowAdmissionViewDtoVerdictEnum),
    );
    yield r'missing_owning_row';
    yield serializers.serialize(
      object.missingOwningRow,
      specifiedType: const FullType(bool),
    );
    yield r'unapproved_elements';
    yield serializers.serialize(
      object.unapprovedElements,
      specifiedType: const FullType(BuiltList, [
        FullType(WorkflowUnapprovedElementDto),
      ]),
    );
    yield r'reachable';
    yield serializers.serialize(
      object.reachable,
      specifiedType: const FullType(bool),
    );
    yield r'reachability_reason';
    yield serializers.serialize(
      object.reachabilityReason,
      specifiedType: const FullType(
        WorkflowAdmissionViewDtoReachabilityReasonEnum,
      ),
    );
    yield r'enabled_in_profiles';
    yield serializers.serialize(
      object.enabledInProfiles,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'signed_decision';
    yield serializers.serialize(
      object.signedDecision,
      specifiedType: const FullType(WorkflowAdmissionViewDtoSignedDecisionEnum),
    );
    yield r'contract_version';
    yield serializers.serialize(
      object.contractVersion,
      specifiedType: const FullType(String),
    );
    yield r'contract_digest';
    yield serializers.serialize(
      object.contractDigest,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    WorkflowAdmissionViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required WorkflowAdmissionViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'subject_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      WorkflowAdmissionViewDtoSubjectKindEnum,
                    ),
                  )
                  as WorkflowAdmissionViewDtoSubjectKindEnum;
          result.subjectKind = valueDes;
          break;
        case r'declaration_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.declarationId = valueDes;
          break;
        case r'owning_requirement_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.owningRequirementId = valueDes;
          break;
        case r'verdict':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      WorkflowAdmissionViewDtoVerdictEnum,
                    ),
                  )
                  as WorkflowAdmissionViewDtoVerdictEnum;
          result.verdict = valueDes;
          break;
        case r'missing_owning_row':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.missingOwningRow = valueDes;
          break;
        case r'unapproved_elements':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(WorkflowUnapprovedElementDto),
                    ]),
                  )
                  as BuiltList<WorkflowUnapprovedElementDto>;
          result.unapprovedElements.replace(valueDes);
          break;
        case r'reachable':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.reachable = valueDes;
          break;
        case r'reachability_reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      WorkflowAdmissionViewDtoReachabilityReasonEnum,
                    ),
                  )
                  as WorkflowAdmissionViewDtoReachabilityReasonEnum;
          result.reachabilityReason = valueDes;
          break;
        case r'enabled_in_profiles':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.enabledInProfiles.replace(valueDes);
          break;
        case r'signed_decision':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      WorkflowAdmissionViewDtoSignedDecisionEnum,
                    ),
                  )
                  as WorkflowAdmissionViewDtoSignedDecisionEnum;
          result.signedDecision = valueDes;
          break;
        case r'contract_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.contractVersion = valueDes;
          break;
        case r'contract_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.contractDigest = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WorkflowAdmissionViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WorkflowAdmissionViewDtoBuilder();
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

class WorkflowAdmissionViewDtoSubjectKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'declaration')
  static const WorkflowAdmissionViewDtoSubjectKindEnum declaration =
      _$workflowAdmissionViewDtoSubjectKindEnum_declaration;
  @BuiltValueEnumConst(wireName: r'contract_entry')
  static const WorkflowAdmissionViewDtoSubjectKindEnum contractEntry =
      _$workflowAdmissionViewDtoSubjectKindEnum_contractEntry;

  static Serializer<WorkflowAdmissionViewDtoSubjectKindEnum> get serializer =>
      _$workflowAdmissionViewDtoSubjectKindEnumSerializer;

  const WorkflowAdmissionViewDtoSubjectKindEnum._(String name) : super(name);

  static BuiltSet<WorkflowAdmissionViewDtoSubjectKindEnum> get values =>
      _$workflowAdmissionViewDtoSubjectKindEnumValues;
  static WorkflowAdmissionViewDtoSubjectKindEnum valueOf(String name) =>
      _$workflowAdmissionViewDtoSubjectKindEnumValueOf(name);
}

class WorkflowAdmissionViewDtoVerdictEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'admitted_spec_only')
  static const WorkflowAdmissionViewDtoVerdictEnum admittedSpecOnly =
      _$workflowAdmissionViewDtoVerdictEnum_admittedSpecOnly;
  @BuiltValueEnumConst(wireName: r'refused')
  static const WorkflowAdmissionViewDtoVerdictEnum refused =
      _$workflowAdmissionViewDtoVerdictEnum_refused;

  static Serializer<WorkflowAdmissionViewDtoVerdictEnum> get serializer =>
      _$workflowAdmissionViewDtoVerdictEnumSerializer;

  const WorkflowAdmissionViewDtoVerdictEnum._(String name) : super(name);

  static BuiltSet<WorkflowAdmissionViewDtoVerdictEnum> get values =>
      _$workflowAdmissionViewDtoVerdictEnumValues;
  static WorkflowAdmissionViewDtoVerdictEnum valueOf(String name) =>
      _$workflowAdmissionViewDtoVerdictEnumValueOf(name);
}

class WorkflowAdmissionViewDtoReachabilityReasonEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'declaration_refused')
  static const WorkflowAdmissionViewDtoReachabilityReasonEnum
  declarationRefused =
      _$workflowAdmissionViewDtoReachabilityReasonEnum_declarationRefused;
  @BuiltValueEnumConst(wireName: r'release_authority_unavailable')
  static const WorkflowAdmissionViewDtoReachabilityReasonEnum
  releaseAuthorityUnavailable =
      _$workflowAdmissionViewDtoReachabilityReasonEnum_releaseAuthorityUnavailable;
  @BuiltValueEnumConst(wireName: r'no_profile_enables_outcome')
  static const WorkflowAdmissionViewDtoReachabilityReasonEnum
  noProfileEnablesOutcome =
      _$workflowAdmissionViewDtoReachabilityReasonEnum_noProfileEnablesOutcome;

  static Serializer<WorkflowAdmissionViewDtoReachabilityReasonEnum>
  get serializer => _$workflowAdmissionViewDtoReachabilityReasonEnumSerializer;

  const WorkflowAdmissionViewDtoReachabilityReasonEnum._(String name)
    : super(name);

  static BuiltSet<WorkflowAdmissionViewDtoReachabilityReasonEnum> get values =>
      _$workflowAdmissionViewDtoReachabilityReasonEnumValues;
  static WorkflowAdmissionViewDtoReachabilityReasonEnum valueOf(String name) =>
      _$workflowAdmissionViewDtoReachabilityReasonEnumValueOf(name);
}

class WorkflowAdmissionViewDtoSignedDecisionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'absent')
  static const WorkflowAdmissionViewDtoSignedDecisionEnum absent =
      _$workflowAdmissionViewDtoSignedDecisionEnum_absent;

  static Serializer<WorkflowAdmissionViewDtoSignedDecisionEnum>
  get serializer => _$workflowAdmissionViewDtoSignedDecisionEnumSerializer;

  const WorkflowAdmissionViewDtoSignedDecisionEnum._(String name) : super(name);

  static BuiltSet<WorkflowAdmissionViewDtoSignedDecisionEnum> get values =>
      _$workflowAdmissionViewDtoSignedDecisionEnumValues;
  static WorkflowAdmissionViewDtoSignedDecisionEnum valueOf(String name) =>
      _$workflowAdmissionViewDtoSignedDecisionEnumValueOf(name);
}
