//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'webhook_revocation_view.g.dart';

/// WebhookRevocationView
///
/// Properties:
/// * [id]
/// * [status]
/// * [cancelledDeliveries]
@BuiltValue()
abstract class WebhookRevocationView
    implements Built<WebhookRevocationView, WebhookRevocationViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'status')
  WebhookRevocationViewStatusEnum get status;
  // enum statusEnum {  REVOKED,  };

  @BuiltValueField(wireName: r'cancelled_deliveries')
  int get cancelledDeliveries;

  WebhookRevocationView._();

  factory WebhookRevocationView([
    void updates(WebhookRevocationViewBuilder b),
  ]) = _$WebhookRevocationView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WebhookRevocationViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WebhookRevocationView> get serializer =>
      _$WebhookRevocationViewSerializer();
}

class _$WebhookRevocationViewSerializer
    implements PrimitiveSerializer<WebhookRevocationView> {
  @override
  final Iterable<Type> types = const [
    WebhookRevocationView,
    _$WebhookRevocationView,
  ];

  @override
  final String wireName = r'WebhookRevocationView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WebhookRevocationView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(WebhookRevocationViewStatusEnum),
    );
    yield r'cancelled_deliveries';
    yield serializers.serialize(
      object.cancelledDeliveries,
      specifiedType: const FullType(int),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    WebhookRevocationView object, {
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
    required WebhookRevocationViewBuilder result,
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
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      WebhookRevocationViewStatusEnum,
                    ),
                  )
                  as WebhookRevocationViewStatusEnum;
          result.status = valueDes;
          break;
        case r'cancelled_deliveries':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.cancelledDeliveries = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WebhookRevocationView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WebhookRevocationViewBuilder();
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

class WebhookRevocationViewStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'REVOKED')
  static const WebhookRevocationViewStatusEnum REVOKED =
      _$webhookRevocationViewStatusEnum_REVOKED;

  static Serializer<WebhookRevocationViewStatusEnum> get serializer =>
      _$webhookRevocationViewStatusEnumSerializer;

  const WebhookRevocationViewStatusEnum._(String name) : super(name);

  static BuiltSet<WebhookRevocationViewStatusEnum> get values =>
      _$webhookRevocationViewStatusEnumValues;
  static WebhookRevocationViewStatusEnum valueOf(String name) =>
      _$webhookRevocationViewStatusEnumValueOf(name);
}
