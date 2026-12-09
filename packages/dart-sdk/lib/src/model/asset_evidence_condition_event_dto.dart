//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_evidence_condition_event_dto.g.dart';

/// AssetEvidenceConditionEventDto
///
/// Properties:
/// * [intentId] - Stable operation id (idempotency); same as Idempotency-Key
/// * [baseVersion] - Condition/location version the caller observed
/// * [condition]
/// * [location]
/// * [reason] - Why it changed
@BuiltValue()
abstract class AssetEvidenceConditionEventDto
    implements
        Built<
          AssetEvidenceConditionEventDto,
          AssetEvidenceConditionEventDtoBuilder
        > {
  /// Stable operation id (idempotency); same as Idempotency-Key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Condition/location version the caller observed
  @BuiltValueField(wireName: r'baseVersion')
  num get baseVersion;

  @BuiltValueField(wireName: r'condition')
  String? get condition;

  @BuiltValueField(wireName: r'location')
  String? get location;

  /// Why it changed
  @BuiltValueField(wireName: r'reason')
  String? get reason;

  AssetEvidenceConditionEventDto._();

  factory AssetEvidenceConditionEventDto([
    void updates(AssetEvidenceConditionEventDtoBuilder b),
  ]) = _$AssetEvidenceConditionEventDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetEvidenceConditionEventDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetEvidenceConditionEventDto> get serializer =>
      _$AssetEvidenceConditionEventDtoSerializer();
}

class _$AssetEvidenceConditionEventDtoSerializer
    implements PrimitiveSerializer<AssetEvidenceConditionEventDto> {
  @override
  final Iterable<Type> types = const [
    AssetEvidenceConditionEventDto,
    _$AssetEvidenceConditionEventDto,
  ];

  @override
  final String wireName = r'AssetEvidenceConditionEventDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetEvidenceConditionEventDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'baseVersion';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    if (object.condition != null) {
      yield r'condition';
      yield serializers.serialize(
        object.condition,
        specifiedType: const FullType(String),
      );
    }
    if (object.location != null) {
      yield r'location';
      yield serializers.serialize(
        object.location,
        specifiedType: const FullType(String),
      );
    }
    if (object.reason != null) {
      yield r'reason';
      yield serializers.serialize(
        object.reason,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetEvidenceConditionEventDto object, {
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
    required AssetEvidenceConditionEventDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'baseVersion':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
          break;
        case r'condition':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.condition = valueDes;
          break;
        case r'location':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.location = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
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
  AssetEvidenceConditionEventDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetEvidenceConditionEventDtoBuilder();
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
