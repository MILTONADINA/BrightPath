//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_video_webhook_rejected_dto.g.dart';

/// LmsVideoWebhookRejectedDto
///
/// Properties:
/// * [code]
/// * [message]
/// * [details]
@BuiltValue()
abstract class LmsVideoWebhookRejectedDto
    implements
        Built<LmsVideoWebhookRejectedDto, LmsVideoWebhookRejectedDtoBuilder> {
  @BuiltValueField(wireName: r'code')
  String get code;

  @BuiltValueField(wireName: r'message')
  String get message;

  @BuiltValueField(wireName: r'details')
  JsonObject? get details;

  LmsVideoWebhookRejectedDto._();

  factory LmsVideoWebhookRejectedDto([
    void updates(LmsVideoWebhookRejectedDtoBuilder b),
  ]) = _$LmsVideoWebhookRejectedDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsVideoWebhookRejectedDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsVideoWebhookRejectedDto> get serializer =>
      _$LmsVideoWebhookRejectedDtoSerializer();
}

class _$LmsVideoWebhookRejectedDtoSerializer
    implements PrimitiveSerializer<LmsVideoWebhookRejectedDto> {
  @override
  final Iterable<Type> types = const [
    LmsVideoWebhookRejectedDto,
    _$LmsVideoWebhookRejectedDto,
  ];

  @override
  final String wireName = r'LmsVideoWebhookRejectedDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsVideoWebhookRejectedDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'code';
    yield serializers.serialize(
      object.code,
      specifiedType: const FullType(String),
    );
    yield r'message';
    yield serializers.serialize(
      object.message,
      specifiedType: const FullType(String),
    );
    yield r'details';
    yield object.details == null
        ? null
        : serializers.serialize(
            object.details,
            specifiedType: const FullType.nullable(JsonObject),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsVideoWebhookRejectedDto object, {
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
    required LmsVideoWebhookRejectedDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.code = valueDes;
          break;
        case r'message':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.message = valueDes;
          break;
        case r'details':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(JsonObject),
                  )
                  as JsonObject?;
          if (valueDes == null) continue;
          result.details = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsVideoWebhookRejectedDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsVideoWebhookRejectedDtoBuilder();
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
