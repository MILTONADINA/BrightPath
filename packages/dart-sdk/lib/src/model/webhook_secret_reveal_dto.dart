//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/webhook_subscription_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'webhook_secret_reveal_dto.g.dart';

/// WebhookSecretRevealDto
///
/// Properties:
/// * [subscription]
/// * [secret] - Shown once; null on an idempotent replay of the same intent
/// * [keyId]
@BuiltValue()
abstract class WebhookSecretRevealDto
    implements Built<WebhookSecretRevealDto, WebhookSecretRevealDtoBuilder> {
  @BuiltValueField(wireName: r'subscription')
  WebhookSubscriptionViewDto get subscription;

  /// Shown once; null on an idempotent replay of the same intent
  @BuiltValueField(wireName: r'secret')
  String? get secret;

  @BuiltValueField(wireName: r'key_id')
  String get keyId;

  WebhookSecretRevealDto._();

  factory WebhookSecretRevealDto([
    void updates(WebhookSecretRevealDtoBuilder b),
  ]) = _$WebhookSecretRevealDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WebhookSecretRevealDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WebhookSecretRevealDto> get serializer =>
      _$WebhookSecretRevealDtoSerializer();
}

class _$WebhookSecretRevealDtoSerializer
    implements PrimitiveSerializer<WebhookSecretRevealDto> {
  @override
  final Iterable<Type> types = const [
    WebhookSecretRevealDto,
    _$WebhookSecretRevealDto,
  ];

  @override
  final String wireName = r'WebhookSecretRevealDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WebhookSecretRevealDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'subscription';
    yield serializers.serialize(
      object.subscription,
      specifiedType: const FullType(WebhookSubscriptionViewDto),
    );
    if (object.secret != null) {
      yield r'secret';
      yield serializers.serialize(
        object.secret,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'key_id';
    yield serializers.serialize(
      object.keyId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    WebhookSecretRevealDto object, {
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
    required WebhookSecretRevealDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'subscription':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(WebhookSubscriptionViewDto),
                  )
                  as WebhookSubscriptionViewDto;
          result.subscription.replace(valueDes);
          break;
        case r'secret':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.secret = valueDes;
          break;
        case r'key_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.keyId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WebhookSecretRevealDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WebhookSecretRevealDtoBuilder();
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
