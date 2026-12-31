//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_evidence_criteria_dto.g.dart';

/// RecordEvidenceCriteriaDto
///
/// Properties:
/// * [allowedEvidencePurposes]
/// * [deadlinePolicyRef]
/// * [intentId]
@BuiltValue()
abstract class RecordEvidenceCriteriaDto
    implements
        Built<RecordEvidenceCriteriaDto, RecordEvidenceCriteriaDtoBuilder> {
  @BuiltValueField(wireName: r'allowed_evidence_purposes')
  BuiltList<String> get allowedEvidencePurposes;

  @BuiltValueField(wireName: r'deadline_policy_ref')
  String get deadlinePolicyRef;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  RecordEvidenceCriteriaDto._();

  factory RecordEvidenceCriteriaDto(
          [void updates(RecordEvidenceCriteriaDtoBuilder b)]) =
      _$RecordEvidenceCriteriaDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordEvidenceCriteriaDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordEvidenceCriteriaDto> get serializer =>
      _$RecordEvidenceCriteriaDtoSerializer();
}

class _$RecordEvidenceCriteriaDtoSerializer
    implements PrimitiveSerializer<RecordEvidenceCriteriaDto> {
  @override
  final Iterable<Type> types = const [
    RecordEvidenceCriteriaDto,
    _$RecordEvidenceCriteriaDto
  ];

  @override
  final String wireName = r'RecordEvidenceCriteriaDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordEvidenceCriteriaDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'allowed_evidence_purposes';
    yield serializers.serialize(
      object.allowedEvidencePurposes,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'deadline_policy_ref';
    yield serializers.serialize(
      object.deadlinePolicyRef,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordEvidenceCriteriaDto object, {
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
    required RecordEvidenceCriteriaDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'allowed_evidence_purposes':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.allowedEvidencePurposes.replace(valueDes);
          break;
        case r'deadline_policy_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.deadlinePolicyRef = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordEvidenceCriteriaDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordEvidenceCriteriaDtoBuilder();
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
