//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'retention_policy_draft_dto.g.dart';

/// RetentionPolicyDraftDto
///
/// Properties:
/// * [intentId] - Client id of this write
/// * [reason]
/// * [recordKind]
/// * [retentionClass]
/// * [periodDays] - Entered by the school (LB-08)
@BuiltValue()
abstract class RetentionPolicyDraftDto
    implements Built<RetentionPolicyDraftDto, RetentionPolicyDraftDtoBuilder> {
  /// Client id of this write
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'record_kind')
  RetentionPolicyDraftDtoRecordKindEnum get recordKind;
  // enum recordKindEnum {  incident_evidence,  visitor_entry,  round_observation,  };

  @BuiltValueField(wireName: r'retention_class')
  String get retentionClass;

  /// Entered by the school (LB-08)
  @BuiltValueField(wireName: r'period_days')
  num get periodDays;

  RetentionPolicyDraftDto._();

  factory RetentionPolicyDraftDto(
          [void updates(RetentionPolicyDraftDtoBuilder b)]) =
      _$RetentionPolicyDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RetentionPolicyDraftDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RetentionPolicyDraftDto> get serializer =>
      _$RetentionPolicyDraftDtoSerializer();
}

class _$RetentionPolicyDraftDtoSerializer
    implements PrimitiveSerializer<RetentionPolicyDraftDto> {
  @override
  final Iterable<Type> types = const [
    RetentionPolicyDraftDto,
    _$RetentionPolicyDraftDto
  ];

  @override
  final String wireName = r'RetentionPolicyDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RetentionPolicyDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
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
    yield r'record_kind';
    yield serializers.serialize(
      object.recordKind,
      specifiedType: const FullType(RetentionPolicyDraftDtoRecordKindEnum),
    );
    yield r'retention_class';
    yield serializers.serialize(
      object.retentionClass,
      specifiedType: const FullType(String),
    );
    yield r'period_days';
    yield serializers.serialize(
      object.periodDays,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RetentionPolicyDraftDto object, {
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
    required RetentionPolicyDraftDtoBuilder result,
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
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'record_kind':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(RetentionPolicyDraftDtoRecordKindEnum),
          ) as RetentionPolicyDraftDtoRecordKindEnum;
          result.recordKind = valueDes;
          break;
        case r'retention_class':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.retentionClass = valueDes;
          break;
        case r'period_days':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.periodDays = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RetentionPolicyDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RetentionPolicyDraftDtoBuilder();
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

class RetentionPolicyDraftDtoRecordKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'incident_evidence')
  static const RetentionPolicyDraftDtoRecordKindEnum incidentEvidence =
      _$retentionPolicyDraftDtoRecordKindEnum_incidentEvidence;
  @BuiltValueEnumConst(wireName: r'visitor_entry')
  static const RetentionPolicyDraftDtoRecordKindEnum visitorEntry =
      _$retentionPolicyDraftDtoRecordKindEnum_visitorEntry;
  @BuiltValueEnumConst(wireName: r'round_observation')
  static const RetentionPolicyDraftDtoRecordKindEnum roundObservation =
      _$retentionPolicyDraftDtoRecordKindEnum_roundObservation;

  static Serializer<RetentionPolicyDraftDtoRecordKindEnum> get serializer =>
      _$retentionPolicyDraftDtoRecordKindEnumSerializer;

  const RetentionPolicyDraftDtoRecordKindEnum._(String name) : super(name);

  static BuiltSet<RetentionPolicyDraftDtoRecordKindEnum> get values =>
      _$retentionPolicyDraftDtoRecordKindEnumValues;
  static RetentionPolicyDraftDtoRecordKindEnum valueOf(String name) =>
      _$retentionPolicyDraftDtoRecordKindEnumValueOf(name);
}
