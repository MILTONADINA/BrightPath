//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'webhook_delivery_replay_view.g.dart';

/// WebhookDeliveryReplayView
///
/// Properties:
/// * [replayed]
@BuiltValue()
abstract class WebhookDeliveryReplayView
    implements
        Built<WebhookDeliveryReplayView, WebhookDeliveryReplayViewBuilder> {
  @BuiltValueField(wireName: r'replayed')
  int get replayed;

  WebhookDeliveryReplayView._();

  factory WebhookDeliveryReplayView(
          [void updates(WebhookDeliveryReplayViewBuilder b)]) =
      _$WebhookDeliveryReplayView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WebhookDeliveryReplayViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WebhookDeliveryReplayView> get serializer =>
      _$WebhookDeliveryReplayViewSerializer();
}

class _$WebhookDeliveryReplayViewSerializer
    implements PrimitiveSerializer<WebhookDeliveryReplayView> {
  @override
  final Iterable<Type> types = const [
    WebhookDeliveryReplayView,
    _$WebhookDeliveryReplayView
  ];

  @override
  final String wireName = r'WebhookDeliveryReplayView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WebhookDeliveryReplayView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(int),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    WebhookDeliveryReplayView object, {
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
    required WebhookDeliveryReplayViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'replayed':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.replayed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WebhookDeliveryReplayView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WebhookDeliveryReplayViewBuilder();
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
