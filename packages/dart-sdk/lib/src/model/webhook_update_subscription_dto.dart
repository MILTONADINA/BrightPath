//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'webhook_update_subscription_dto.g.dart';

/// WebhookUpdateSubscriptionDto
///
/// Properties:
/// * [organizationId] - School (organization) id
/// * [intentId]
/// * [version] - Compare-and-set version
/// * [enabled]
/// * [events]
@BuiltValue()
abstract class WebhookUpdateSubscriptionDto
    implements
        Built<
          WebhookUpdateSubscriptionDto,
          WebhookUpdateSubscriptionDtoBuilder
        > {
  /// School (organization) id
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Compare-and-set version
  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'enabled')
  bool? get enabled;

  @BuiltValueField(wireName: r'events')
  BuiltList<String>? get events;

  WebhookUpdateSubscriptionDto._();

  factory WebhookUpdateSubscriptionDto([
    void updates(WebhookUpdateSubscriptionDtoBuilder b),
  ]) = _$WebhookUpdateSubscriptionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WebhookUpdateSubscriptionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WebhookUpdateSubscriptionDto> get serializer =>
      _$WebhookUpdateSubscriptionDtoSerializer();
}

class _$WebhookUpdateSubscriptionDtoSerializer
    implements PrimitiveSerializer<WebhookUpdateSubscriptionDto> {
  @override
  final Iterable<Type> types = const [
    WebhookUpdateSubscriptionDto,
    _$WebhookUpdateSubscriptionDto,
  ];

  @override
  final String wireName = r'WebhookUpdateSubscriptionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WebhookUpdateSubscriptionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    if (object.enabled != null) {
      yield r'enabled';
      yield serializers.serialize(
        object.enabled,
        specifiedType: const FullType(bool),
      );
    }
    if (object.events != null) {
      yield r'events';
      yield serializers.serialize(
        object.events,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    WebhookUpdateSubscriptionDto object, {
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
    required WebhookUpdateSubscriptionDtoBuilder result,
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
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.enabled = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WebhookUpdateSubscriptionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WebhookUpdateSubscriptionDtoBuilder();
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
