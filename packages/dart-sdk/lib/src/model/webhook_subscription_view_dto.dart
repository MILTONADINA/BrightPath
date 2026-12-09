//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'webhook_subscription_view_dto.g.dart';

/// WebhookSubscriptionViewDto
///
/// Properties:
/// * [id]
/// * [destinationHost] - Destination host only
/// * [events]
/// * [status]
/// * [version]
/// * [verifiedAt]
/// * [keyCreatedAt]
@BuiltValue()
abstract class WebhookSubscriptionViewDto
    implements
        Built<WebhookSubscriptionViewDto, WebhookSubscriptionViewDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  /// Destination host only
  @BuiltValueField(wireName: r'destination_host')
  String get destinationHost;

  @BuiltValueField(wireName: r'events')
  BuiltList<String> get events;

  @BuiltValueField(wireName: r'status')
  WebhookSubscriptionViewDtoStatusEnum get status;
  // enum statusEnum {  PENDING_VERIFICATION,  ACTIVE,  DISABLED,  REVOKED,  };

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'verified_at')
  String? get verifiedAt;

  @BuiltValueField(wireName: r'key_created_at')
  String? get keyCreatedAt;

  WebhookSubscriptionViewDto._();

  factory WebhookSubscriptionViewDto([
    void updates(WebhookSubscriptionViewDtoBuilder b),
  ]) = _$WebhookSubscriptionViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WebhookSubscriptionViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WebhookSubscriptionViewDto> get serializer =>
      _$WebhookSubscriptionViewDtoSerializer();
}

class _$WebhookSubscriptionViewDtoSerializer
    implements PrimitiveSerializer<WebhookSubscriptionViewDto> {
  @override
  final Iterable<Type> types = const [
    WebhookSubscriptionViewDto,
    _$WebhookSubscriptionViewDto,
  ];

  @override
  final String wireName = r'WebhookSubscriptionViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WebhookSubscriptionViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'destination_host';
    yield serializers.serialize(
      object.destinationHost,
      specifiedType: const FullType(String),
    );
    yield r'events';
    yield serializers.serialize(
      object.events,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(WebhookSubscriptionViewDtoStatusEnum),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    if (object.verifiedAt != null) {
      yield r'verified_at';
      yield serializers.serialize(
        object.verifiedAt,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.keyCreatedAt != null) {
      yield r'key_created_at';
      yield serializers.serialize(
        object.keyCreatedAt,
        specifiedType: const FullType.nullable(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    WebhookSubscriptionViewDto object, {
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
    required WebhookSubscriptionViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'destination_host':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.destinationHost = valueDes;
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
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      WebhookSubscriptionViewDtoStatusEnum,
                    ),
                  )
                  as WebhookSubscriptionViewDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'verified_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.verifiedAt = valueDes;
          break;
        case r'key_created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.keyCreatedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WebhookSubscriptionViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WebhookSubscriptionViewDtoBuilder();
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

class WebhookSubscriptionViewDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PENDING_VERIFICATION')
  static const WebhookSubscriptionViewDtoStatusEnum PENDING_VERIFICATION =
      _$webhookSubscriptionViewDtoStatusEnum_PENDING_VERIFICATION;
  @BuiltValueEnumConst(wireName: r'ACTIVE')
  static const WebhookSubscriptionViewDtoStatusEnum ACTIVE =
      _$webhookSubscriptionViewDtoStatusEnum_ACTIVE;
  @BuiltValueEnumConst(wireName: r'DISABLED')
  static const WebhookSubscriptionViewDtoStatusEnum DISABLED =
      _$webhookSubscriptionViewDtoStatusEnum_DISABLED;
  @BuiltValueEnumConst(wireName: r'REVOKED')
  static const WebhookSubscriptionViewDtoStatusEnum REVOKED =
      _$webhookSubscriptionViewDtoStatusEnum_REVOKED;

  static Serializer<WebhookSubscriptionViewDtoStatusEnum> get serializer =>
      _$webhookSubscriptionViewDtoStatusEnumSerializer;

  const WebhookSubscriptionViewDtoStatusEnum._(String name) : super(name);

  static BuiltSet<WebhookSubscriptionViewDtoStatusEnum> get values =>
      _$webhookSubscriptionViewDtoStatusEnumValues;
  static WebhookSubscriptionViewDtoStatusEnum valueOf(String name) =>
      _$webhookSubscriptionViewDtoStatusEnumValueOf(name);
}
