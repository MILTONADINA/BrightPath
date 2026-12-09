//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'webhook_replay_deliveries_dto.g.dart';

/// WebhookReplayDeliveriesDto
///
/// Properties:
/// * [organizationId]
/// * [deliveryIds]
/// * [intentId]
@BuiltValue()
abstract class WebhookReplayDeliveriesDto
    implements
        Built<WebhookReplayDeliveriesDto, WebhookReplayDeliveriesDtoBuilder> {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'delivery_ids')
  BuiltList<String> get deliveryIds;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  WebhookReplayDeliveriesDto._();

  factory WebhookReplayDeliveriesDto([
    void updates(WebhookReplayDeliveriesDtoBuilder b),
  ]) = _$WebhookReplayDeliveriesDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WebhookReplayDeliveriesDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WebhookReplayDeliveriesDto> get serializer =>
      _$WebhookReplayDeliveriesDtoSerializer();
}

class _$WebhookReplayDeliveriesDtoSerializer
    implements PrimitiveSerializer<WebhookReplayDeliveriesDto> {
  @override
  final Iterable<Type> types = const [
    WebhookReplayDeliveriesDto,
    _$WebhookReplayDeliveriesDto,
  ];

  @override
  final String wireName = r'WebhookReplayDeliveriesDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WebhookReplayDeliveriesDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'delivery_ids';
    yield serializers.serialize(
      object.deliveryIds,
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
    WebhookReplayDeliveriesDto object, {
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
    required WebhookReplayDeliveriesDtoBuilder result,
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
        case r'delivery_ids':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.deliveryIds.replace(valueDes);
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
  WebhookReplayDeliveriesDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WebhookReplayDeliveriesDtoBuilder();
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
