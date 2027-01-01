//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'feature_publish_dto.g.dart';

/// FeaturePublishDto
///
/// Properties:
/// * [intentId]
@BuiltValue()
abstract class FeaturePublishDto
    implements Built<FeaturePublishDto, FeaturePublishDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  FeaturePublishDto._();

  factory FeaturePublishDto([void updates(FeaturePublishDtoBuilder b)]) =
      _$FeaturePublishDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FeaturePublishDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FeaturePublishDto> get serializer =>
      _$FeaturePublishDtoSerializer();
}

class _$FeaturePublishDtoSerializer
    implements PrimitiveSerializer<FeaturePublishDto> {
  @override
  final Iterable<Type> types = const [FeaturePublishDto, _$FeaturePublishDto];

  @override
  final String wireName = r'FeaturePublishDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FeaturePublishDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FeaturePublishDto object, {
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
    required FeaturePublishDtoBuilder result,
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FeaturePublishDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FeaturePublishDtoBuilder();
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
