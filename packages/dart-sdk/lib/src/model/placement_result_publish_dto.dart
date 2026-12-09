//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'placement_result_publish_dto.g.dart';

/// PlacementResultPublishDto
///
/// Properties:
/// * [intentId]
/// * [outcomeId] - The FR-012 outcome of this placement to publish; it must be the latest recorded outcome
/// * [baseResultVersion] - The latest result version number the publisher read (0 when none is published); a stale value is refused with WORKFLOW.VERSION.STALE
/// * [reason] - Publication statement shown with the result
@BuiltValue()
abstract class PlacementResultPublishDto
    implements
        Built<PlacementResultPublishDto, PlacementResultPublishDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The FR-012 outcome of this placement to publish; it must be the latest recorded outcome
  @BuiltValueField(wireName: r'outcome_id')
  String get outcomeId;

  /// The latest result version number the publisher read (0 when none is published); a stale value is refused with WORKFLOW.VERSION.STALE
  @BuiltValueField(wireName: r'base_result_version')
  num get baseResultVersion;

  /// Publication statement shown with the result
  @BuiltValueField(wireName: r'reason')
  String get reason;

  PlacementResultPublishDto._();

  factory PlacementResultPublishDto([
    void updates(PlacementResultPublishDtoBuilder b),
  ]) = _$PlacementResultPublishDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlacementResultPublishDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlacementResultPublishDto> get serializer =>
      _$PlacementResultPublishDtoSerializer();
}

class _$PlacementResultPublishDtoSerializer
    implements PrimitiveSerializer<PlacementResultPublishDto> {
  @override
  final Iterable<Type> types = const [
    PlacementResultPublishDto,
    _$PlacementResultPublishDto,
  ];

  @override
  final String wireName = r'PlacementResultPublishDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlacementResultPublishDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'outcome_id';
    yield serializers.serialize(
      object.outcomeId,
      specifiedType: const FullType(String),
    );
    yield r'base_result_version';
    yield serializers.serialize(
      object.baseResultVersion,
      specifiedType: const FullType(num),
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
    PlacementResultPublishDto object, {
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
    required PlacementResultPublishDtoBuilder result,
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
        case r'outcome_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.outcomeId = valueDes;
          break;
        case r'base_result_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseResultVersion = valueDes;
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
  PlacementResultPublishDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlacementResultPublishDtoBuilder();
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
