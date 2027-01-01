//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'research_decision_write_dto.g.dart';

/// ResearchDecisionWriteDto
///
/// Properties:
/// * [organizationId]
/// * [subjectUserId]
/// * [intentId]
/// * [reason]
/// * [evidence]
/// * [provenance]
/// * [validFrom]
/// * [validTo]
/// * [projectId]
/// * [capability]
/// * [supersedesId]
/// * [resourceId] - Ending only: a panel or grant row recorded outside the ledger; send this or supersedes_id.
@BuiltValue()
abstract class ResearchDecisionWriteDto
    implements
        Built<ResearchDecisionWriteDto, ResearchDecisionWriteDtoBuilder> {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'subject_user_id')
  String get subjectUserId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'evidence')
  String get evidence;

  @BuiltValueField(wireName: r'provenance')
  String get provenance;

  @BuiltValueField(wireName: r'valid_from')
  DateTime get validFrom;

  @BuiltValueField(wireName: r'valid_to')
  DateTime get validTo;

  @BuiltValueField(wireName: r'project_id')
  String? get projectId;

  @BuiltValueField(wireName: r'capability')
  ResearchDecisionWriteDtoCapabilityEnum? get capability;
  // enum capabilityEnum {  research.ethics.approve,  research.supervisor.assign,  research.result.issue,  research.examiner.appoint,  research.grant.issue,  };

  @BuiltValueField(wireName: r'supersedes_id')
  String? get supersedesId;

  /// Ending only: a panel or grant row recorded outside the ledger; send this or supersedes_id.
  @BuiltValueField(wireName: r'resource_id')
  String? get resourceId;

  ResearchDecisionWriteDto._();

  factory ResearchDecisionWriteDto(
          [void updates(ResearchDecisionWriteDtoBuilder b)]) =
      _$ResearchDecisionWriteDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ResearchDecisionWriteDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ResearchDecisionWriteDto> get serializer =>
      _$ResearchDecisionWriteDtoSerializer();
}

class _$ResearchDecisionWriteDtoSerializer
    implements PrimitiveSerializer<ResearchDecisionWriteDto> {
  @override
  final Iterable<Type> types = const [
    ResearchDecisionWriteDto,
    _$ResearchDecisionWriteDto
  ];

  @override
  final String wireName = r'ResearchDecisionWriteDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ResearchDecisionWriteDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'subject_user_id';
    yield serializers.serialize(
      object.subjectUserId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'evidence';
    yield serializers.serialize(
      object.evidence,
      specifiedType: const FullType(String),
    );
    yield r'provenance';
    yield serializers.serialize(
      object.provenance,
      specifiedType: const FullType(String),
    );
    yield r'valid_from';
    yield serializers.serialize(
      object.validFrom,
      specifiedType: const FullType(DateTime),
    );
    yield r'valid_to';
    yield serializers.serialize(
      object.validTo,
      specifiedType: const FullType(DateTime),
    );
    if (object.projectId != null) {
      yield r'project_id';
      yield serializers.serialize(
        object.projectId,
        specifiedType: const FullType(String),
      );
    }
    if (object.capability != null) {
      yield r'capability';
      yield serializers.serialize(
        object.capability,
        specifiedType: const FullType(ResearchDecisionWriteDtoCapabilityEnum),
      );
    }
    if (object.supersedesId != null) {
      yield r'supersedes_id';
      yield serializers.serialize(
        object.supersedesId,
        specifiedType: const FullType(String),
      );
    }
    if (object.resourceId != null) {
      yield r'resource_id';
      yield serializers.serialize(
        object.resourceId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    ResearchDecisionWriteDto object, {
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
    required ResearchDecisionWriteDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'subject_user_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.subjectUserId = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'evidence':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.evidence = valueDes;
          break;
        case r'provenance':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.provenance = valueDes;
          break;
        case r'valid_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.validFrom = valueDes;
          break;
        case r'valid_to':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.validTo = valueDes;
          break;
        case r'project_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.projectId = valueDes;
          break;
        case r'capability':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(ResearchDecisionWriteDtoCapabilityEnum),
          ) as ResearchDecisionWriteDtoCapabilityEnum;
          result.capability = valueDes;
          break;
        case r'supersedes_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.supersedesId = valueDes;
          break;
        case r'resource_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.resourceId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ResearchDecisionWriteDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ResearchDecisionWriteDtoBuilder();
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

class ResearchDecisionWriteDtoCapabilityEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'research.ethics.approve')
  static const ResearchDecisionWriteDtoCapabilityEnum
      researchPeriodEthicsPeriodApprove =
      _$researchDecisionWriteDtoCapabilityEnum_researchPeriodEthicsPeriodApprove;
  @BuiltValueEnumConst(wireName: r'research.supervisor.assign')
  static const ResearchDecisionWriteDtoCapabilityEnum
      researchPeriodSupervisorPeriodAssign =
      _$researchDecisionWriteDtoCapabilityEnum_researchPeriodSupervisorPeriodAssign;
  @BuiltValueEnumConst(wireName: r'research.result.issue')
  static const ResearchDecisionWriteDtoCapabilityEnum
      researchPeriodResultPeriodIssue =
      _$researchDecisionWriteDtoCapabilityEnum_researchPeriodResultPeriodIssue;
  @BuiltValueEnumConst(wireName: r'research.examiner.appoint')
  static const ResearchDecisionWriteDtoCapabilityEnum
      researchPeriodExaminerPeriodAppoint =
      _$researchDecisionWriteDtoCapabilityEnum_researchPeriodExaminerPeriodAppoint;
  @BuiltValueEnumConst(wireName: r'research.grant.issue')
  static const ResearchDecisionWriteDtoCapabilityEnum
      researchPeriodGrantPeriodIssue =
      _$researchDecisionWriteDtoCapabilityEnum_researchPeriodGrantPeriodIssue;

  static Serializer<ResearchDecisionWriteDtoCapabilityEnum> get serializer =>
      _$researchDecisionWriteDtoCapabilityEnumSerializer;

  const ResearchDecisionWriteDtoCapabilityEnum._(String name) : super(name);

  static BuiltSet<ResearchDecisionWriteDtoCapabilityEnum> get values =>
      _$researchDecisionWriteDtoCapabilityEnumValues;
  static ResearchDecisionWriteDtoCapabilityEnum valueOf(String name) =>
      _$researchDecisionWriteDtoCapabilityEnumValueOf(name);
}
