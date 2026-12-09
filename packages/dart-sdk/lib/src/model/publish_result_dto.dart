//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'publish_result_dto.g.dart';

/// PublishResultDto
///
/// Properties:
/// * [intentId] - Client idempotency key
@BuiltValue()
abstract class PublishResultDto
    implements Built<PublishResultDto, PublishResultDtoBuilder> {
  /// Client idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  PublishResultDto._();

  factory PublishResultDto([void updates(PublishResultDtoBuilder b)]) =
      _$PublishResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PublishResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PublishResultDto> get serializer =>
      _$PublishResultDtoSerializer();
}

class _$PublishResultDtoSerializer
    implements PrimitiveSerializer<PublishResultDto> {
  @override
  final Iterable<Type> types = const [PublishResultDto, _$PublishResultDto];

  @override
  final String wireName = r'PublishResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PublishResultDto object, {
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
    PublishResultDto object, {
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
    required PublishResultDtoBuilder result,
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
  PublishResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PublishResultDtoBuilder();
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
