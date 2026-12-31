//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'hr_assignment_decision_dto.g.dart';

/// HrAssignmentDecisionDto
///
/// Properties:
/// * [intentId] - Retain the same intent UUID across online retries
/// * [action]
/// * [priorId]
/// * [reason]
/// * [evidenceRef] - Reference only; never clinical content
/// * [evidenceProvenance]
/// * [effectiveFrom] - ISO calendar day or instant with an explicit timezone
/// * [effectiveTo]
/// * [employmentId]
/// * [kind] - job remains explicitly unavailable pending an authoritative position source
/// * [targetId]
@BuiltValue()
abstract class HrAssignmentDecisionDto
    implements Built<HrAssignmentDecisionDto, HrAssignmentDecisionDtoBuilder> {
  /// Retain the same intent UUID across online retries
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'action')
  HrAssignmentDecisionDtoActionEnum get action;
  // enum actionEnum {  ISSUE,  CORRECT,  REVOKE,  };

  @BuiltValueField(wireName: r'prior_id')
  String? get priorId;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Reference only; never clinical content
  @BuiltValueField(wireName: r'evidence_ref')
  String get evidenceRef;

  @BuiltValueField(wireName: r'evidence_provenance')
  String get evidenceProvenance;

  /// ISO calendar day or instant with an explicit timezone
  @BuiltValueField(wireName: r'effective_from')
  String get effectiveFrom;

  @BuiltValueField(wireName: r'effective_to')
  String? get effectiveTo;

  @BuiltValueField(wireName: r'employment_id')
  String get employmentId;

  /// job remains explicitly unavailable pending an authoritative position source
  @BuiltValueField(wireName: r'kind')
  HrAssignmentDecisionDtoKindEnum get kind;
  // enum kindEnum {  department,  class,  subject,  job,  };

  @BuiltValueField(wireName: r'target_id')
  String get targetId;

  HrAssignmentDecisionDto._();

  factory HrAssignmentDecisionDto(
          [void updates(HrAssignmentDecisionDtoBuilder b)]) =
      _$HrAssignmentDecisionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(HrAssignmentDecisionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<HrAssignmentDecisionDto> get serializer =>
      _$HrAssignmentDecisionDtoSerializer();
}

class _$HrAssignmentDecisionDtoSerializer
    implements PrimitiveSerializer<HrAssignmentDecisionDto> {
  @override
  final Iterable<Type> types = const [
    HrAssignmentDecisionDto,
    _$HrAssignmentDecisionDto
  ];

  @override
  final String wireName = r'HrAssignmentDecisionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    HrAssignmentDecisionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'action';
    yield serializers.serialize(
      object.action,
      specifiedType: const FullType(HrAssignmentDecisionDtoActionEnum),
    );
    if (object.priorId != null) {
      yield r'prior_id';
      yield serializers.serialize(
        object.priorId,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'evidence_ref';
    yield serializers.serialize(
      object.evidenceRef,
      specifiedType: const FullType(String),
    );
    yield r'evidence_provenance';
    yield serializers.serialize(
      object.evidenceProvenance,
      specifiedType: const FullType(String),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(String),
    );
    if (object.effectiveTo != null) {
      yield r'effective_to';
      yield serializers.serialize(
        object.effectiveTo,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'employment_id';
    yield serializers.serialize(
      object.employmentId,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(HrAssignmentDecisionDtoKindEnum),
    );
    yield r'target_id';
    yield serializers.serialize(
      object.targetId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    HrAssignmentDecisionDto object, {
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
    required HrAssignmentDecisionDtoBuilder result,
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
        case r'action':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(HrAssignmentDecisionDtoActionEnum),
          ) as HrAssignmentDecisionDtoActionEnum;
          result.action = valueDes;
          break;
        case r'prior_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.priorId = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'evidence_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.evidenceRef = valueDes;
          break;
        case r'evidence_provenance':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.evidenceProvenance = valueDes;
          break;
        case r'effective_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.effectiveFrom = valueDes;
          break;
        case r'effective_to':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.effectiveTo = valueDes;
          break;
        case r'employment_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.employmentId = valueDes;
          break;
        case r'kind':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(HrAssignmentDecisionDtoKindEnum),
          ) as HrAssignmentDecisionDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'target_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.targetId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  HrAssignmentDecisionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = HrAssignmentDecisionDtoBuilder();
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

class HrAssignmentDecisionDtoActionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ISSUE')
  static const HrAssignmentDecisionDtoActionEnum ISSUE =
      _$hrAssignmentDecisionDtoActionEnum_ISSUE;
  @BuiltValueEnumConst(wireName: r'CORRECT')
  static const HrAssignmentDecisionDtoActionEnum CORRECT =
      _$hrAssignmentDecisionDtoActionEnum_CORRECT;
  @BuiltValueEnumConst(wireName: r'REVOKE')
  static const HrAssignmentDecisionDtoActionEnum REVOKE =
      _$hrAssignmentDecisionDtoActionEnum_REVOKE;

  static Serializer<HrAssignmentDecisionDtoActionEnum> get serializer =>
      _$hrAssignmentDecisionDtoActionEnumSerializer;

  const HrAssignmentDecisionDtoActionEnum._(String name) : super(name);

  static BuiltSet<HrAssignmentDecisionDtoActionEnum> get values =>
      _$hrAssignmentDecisionDtoActionEnumValues;
  static HrAssignmentDecisionDtoActionEnum valueOf(String name) =>
      _$hrAssignmentDecisionDtoActionEnumValueOf(name);
}

class HrAssignmentDecisionDtoKindEnum extends EnumClass {
  /// job remains explicitly unavailable pending an authoritative position source
  @BuiltValueEnumConst(wireName: r'department')
  static const HrAssignmentDecisionDtoKindEnum department =
      _$hrAssignmentDecisionDtoKindEnum_department;

  /// job remains explicitly unavailable pending an authoritative position source
  @BuiltValueEnumConst(wireName: r'class')
  static const HrAssignmentDecisionDtoKindEnum class_ =
      _$hrAssignmentDecisionDtoKindEnum_class_;

  /// job remains explicitly unavailable pending an authoritative position source
  @BuiltValueEnumConst(wireName: r'subject')
  static const HrAssignmentDecisionDtoKindEnum subject =
      _$hrAssignmentDecisionDtoKindEnum_subject;

  /// job remains explicitly unavailable pending an authoritative position source
  @BuiltValueEnumConst(wireName: r'job')
  static const HrAssignmentDecisionDtoKindEnum job =
      _$hrAssignmentDecisionDtoKindEnum_job;

  static Serializer<HrAssignmentDecisionDtoKindEnum> get serializer =>
      _$hrAssignmentDecisionDtoKindEnumSerializer;

  const HrAssignmentDecisionDtoKindEnum._(String name) : super(name);

  static BuiltSet<HrAssignmentDecisionDtoKindEnum> get values =>
      _$hrAssignmentDecisionDtoKindEnumValues;
  static HrAssignmentDecisionDtoKindEnum valueOf(String name) =>
      _$hrAssignmentDecisionDtoKindEnumValueOf(name);
}
