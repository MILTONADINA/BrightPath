//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'webhook_delivery_history_row_view.g.dart';

/// WebhookDeliveryHistoryRowView
///
/// Properties:
/// * [deliveryId]
/// * [eventId]
/// * [eventType]
/// * [attempt]
/// * [status]
/// * [statusClass]
/// * [indeterminate]
/// * [latencyMs]
/// * [nextAttemptAt]
/// * [signingKeyId]
@BuiltValue()
abstract class WebhookDeliveryHistoryRowView
    implements
        Built<
          WebhookDeliveryHistoryRowView,
          WebhookDeliveryHistoryRowViewBuilder
        > {
  @BuiltValueField(wireName: r'delivery_id')
  String get deliveryId;

  @BuiltValueField(wireName: r'event_id')
  String get eventId;

  @BuiltValueField(wireName: r'event_type')
  String get eventType;

  @BuiltValueField(wireName: r'attempt')
  int get attempt;

  @BuiltValueField(wireName: r'status')
  WebhookDeliveryHistoryRowViewStatusEnum get status;
  // enum statusEnum {  PENDING,  IN_FLIGHT,  DELIVERED,  FAILED,  CANCELLED,  };

  @BuiltValueField(wireName: r'status_class')
  String? get statusClass;

  @BuiltValueField(wireName: r'indeterminate')
  bool get indeterminate;

  @BuiltValueField(wireName: r'latency_ms')
  int? get latencyMs;

  @BuiltValueField(wireName: r'next_attempt_at')
  DateTime? get nextAttemptAt;

  @BuiltValueField(wireName: r'signing_key_id')
  String? get signingKeyId;

  WebhookDeliveryHistoryRowView._();

  factory WebhookDeliveryHistoryRowView([
    void updates(WebhookDeliveryHistoryRowViewBuilder b),
  ]) = _$WebhookDeliveryHistoryRowView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WebhookDeliveryHistoryRowViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WebhookDeliveryHistoryRowView> get serializer =>
      _$WebhookDeliveryHistoryRowViewSerializer();
}

class _$WebhookDeliveryHistoryRowViewSerializer
    implements PrimitiveSerializer<WebhookDeliveryHistoryRowView> {
  @override
  final Iterable<Type> types = const [
    WebhookDeliveryHistoryRowView,
    _$WebhookDeliveryHistoryRowView,
  ];

  @override
  final String wireName = r'WebhookDeliveryHistoryRowView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WebhookDeliveryHistoryRowView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'delivery_id';
    yield serializers.serialize(
      object.deliveryId,
      specifiedType: const FullType(String),
    );
    yield r'event_id';
    yield serializers.serialize(
      object.eventId,
      specifiedType: const FullType(String),
    );
    yield r'event_type';
    yield serializers.serialize(
      object.eventType,
      specifiedType: const FullType(String),
    );
    yield r'attempt';
    yield serializers.serialize(
      object.attempt,
      specifiedType: const FullType(int),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(WebhookDeliveryHistoryRowViewStatusEnum),
    );
    yield r'status_class';
    yield object.statusClass == null
        ? null
        : serializers.serialize(
            object.statusClass,
            specifiedType: const FullType.nullable(String),
          );
    yield r'indeterminate';
    yield serializers.serialize(
      object.indeterminate,
      specifiedType: const FullType(bool),
    );
    yield r'latency_ms';
    yield object.latencyMs == null
        ? null
        : serializers.serialize(
            object.latencyMs,
            specifiedType: const FullType.nullable(int),
          );
    yield r'next_attempt_at';
    yield object.nextAttemptAt == null
        ? null
        : serializers.serialize(
            object.nextAttemptAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'signing_key_id';
    yield object.signingKeyId == null
        ? null
        : serializers.serialize(
            object.signingKeyId,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    WebhookDeliveryHistoryRowView object, {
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
    required WebhookDeliveryHistoryRowViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'delivery_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.deliveryId = valueDes;
          break;
        case r'event_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.eventId = valueDes;
          break;
        case r'event_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.eventType = valueDes;
          break;
        case r'attempt':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.attempt = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      WebhookDeliveryHistoryRowViewStatusEnum,
                    ),
                  )
                  as WebhookDeliveryHistoryRowViewStatusEnum;
          result.status = valueDes;
          break;
        case r'status_class':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.statusClass = valueDes;
          break;
        case r'indeterminate':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.indeterminate = valueDes;
          break;
        case r'latency_ms':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(int),
                  )
                  as int?;
          if (valueDes == null) continue;
          result.latencyMs = valueDes;
          break;
        case r'next_attempt_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.nextAttemptAt = valueDes;
          break;
        case r'signing_key_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.signingKeyId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WebhookDeliveryHistoryRowView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WebhookDeliveryHistoryRowViewBuilder();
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

class WebhookDeliveryHistoryRowViewStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PENDING')
  static const WebhookDeliveryHistoryRowViewStatusEnum PENDING =
      _$webhookDeliveryHistoryRowViewStatusEnum_PENDING;
  @BuiltValueEnumConst(wireName: r'IN_FLIGHT')
  static const WebhookDeliveryHistoryRowViewStatusEnum IN_FLIGHT =
      _$webhookDeliveryHistoryRowViewStatusEnum_IN_FLIGHT;
  @BuiltValueEnumConst(wireName: r'DELIVERED')
  static const WebhookDeliveryHistoryRowViewStatusEnum DELIVERED =
      _$webhookDeliveryHistoryRowViewStatusEnum_DELIVERED;
  @BuiltValueEnumConst(wireName: r'FAILED')
  static const WebhookDeliveryHistoryRowViewStatusEnum FAILED =
      _$webhookDeliveryHistoryRowViewStatusEnum_FAILED;
  @BuiltValueEnumConst(wireName: r'CANCELLED')
  static const WebhookDeliveryHistoryRowViewStatusEnum CANCELLED =
      _$webhookDeliveryHistoryRowViewStatusEnum_CANCELLED;

  static Serializer<WebhookDeliveryHistoryRowViewStatusEnum> get serializer =>
      _$webhookDeliveryHistoryRowViewStatusEnumSerializer;

  const WebhookDeliveryHistoryRowViewStatusEnum._(String name) : super(name);

  static BuiltSet<WebhookDeliveryHistoryRowViewStatusEnum> get values =>
      _$webhookDeliveryHistoryRowViewStatusEnumValues;
  static WebhookDeliveryHistoryRowViewStatusEnum valueOf(String name) =>
      _$webhookDeliveryHistoryRowViewStatusEnumValueOf(name);
}
