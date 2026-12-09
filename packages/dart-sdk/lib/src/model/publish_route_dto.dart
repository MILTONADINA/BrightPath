//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'publish_route_dto.g.dart';

/// PublishRouteDto
///
/// Properties:
/// * [intentId] - Idempotency intent id
@BuiltValue()
abstract class PublishRouteDto
    implements Built<PublishRouteDto, PublishRouteDtoBuilder> {
  /// Idempotency intent id
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  PublishRouteDto._();

  factory PublishRouteDto([void updates(PublishRouteDtoBuilder b)]) =
      _$PublishRouteDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PublishRouteDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PublishRouteDto> get serializer =>
      _$PublishRouteDtoSerializer();
}

class _$PublishRouteDtoSerializer
    implements PrimitiveSerializer<PublishRouteDto> {
  @override
  final Iterable<Type> types = const [PublishRouteDto, _$PublishRouteDto];

  @override
  final String wireName = r'PublishRouteDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PublishRouteDto object, {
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
    PublishRouteDto object, {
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
    required PublishRouteDtoBuilder result,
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PublishRouteDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PublishRouteDtoBuilder();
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
