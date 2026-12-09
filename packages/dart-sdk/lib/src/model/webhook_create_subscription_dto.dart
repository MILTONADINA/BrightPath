//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'webhook_create_subscription_dto.g.dart';

/// WebhookCreateSubscriptionDto
///
/// Properties:
/// * [organizationId] - School (organization) id
/// * [url]
/// * [events]
/// * [intentId] - Durable idempotency intent
@BuiltValue()
abstract class WebhookCreateSubscriptionDto
    implements
        Built<
          WebhookCreateSubscriptionDto,
          WebhookCreateSubscriptionDtoBuilder
        > {
  /// School (organization) id
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'url')
  String get url;

  @BuiltValueField(wireName: r'events')
  BuiltList<String> get events;

  /// Durable idempotency intent
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  WebhookCreateSubscriptionDto._();

  factory WebhookCreateSubscriptionDto([
    void updates(WebhookCreateSubscriptionDtoBuilder b),
  ]) = _$WebhookCreateSubscriptionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WebhookCreateSubscriptionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WebhookCreateSubscriptionDto> get serializer =>
      _$WebhookCreateSubscriptionDtoSerializer();
}

class _$WebhookCreateSubscriptionDtoSerializer
    implements PrimitiveSerializer<WebhookCreateSubscriptionDto> {
  @override
  final Iterable<Type> types = const [
    WebhookCreateSubscriptionDto,
    _$WebhookCreateSubscriptionDto,
  ];

  @override
  final String wireName = r'WebhookCreateSubscriptionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WebhookCreateSubscriptionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'url';
    yield serializers.serialize(
      object.url,
      specifiedType: const FullType(String),
    );
    yield r'events';
    yield serializers.serialize(
      object.events,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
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
    WebhookCreateSubscriptionDto object, {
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
    required WebhookCreateSubscriptionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'url':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.url = valueDes;
          break;
        case r'events':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.events.replace(valueDes);
          break;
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
  WebhookCreateSubscriptionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WebhookCreateSubscriptionDtoBuilder();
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
