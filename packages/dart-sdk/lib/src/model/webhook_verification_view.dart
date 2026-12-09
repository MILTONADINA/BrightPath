//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'webhook_verification_view.g.dart';

/// WebhookVerificationView
///
/// Properties:
/// * [verified]
/// * [verifiedAt]
@BuiltValue()
abstract class WebhookVerificationView
    implements Built<WebhookVerificationView, WebhookVerificationViewBuilder> {
  @BuiltValueField(wireName: r'verified')
  bool get verified;

  @BuiltValueField(wireName: r'verified_at')
  DateTime get verifiedAt;

  WebhookVerificationView._();

  factory WebhookVerificationView([
    void updates(WebhookVerificationViewBuilder b),
  ]) = _$WebhookVerificationView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WebhookVerificationViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WebhookVerificationView> get serializer =>
      _$WebhookVerificationViewSerializer();
}

class _$WebhookVerificationViewSerializer
    implements PrimitiveSerializer<WebhookVerificationView> {
  @override
  final Iterable<Type> types = const [
    WebhookVerificationView,
    _$WebhookVerificationView,
  ];

  @override
  final String wireName = r'WebhookVerificationView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WebhookVerificationView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'verified';
    yield serializers.serialize(
      object.verified,
      specifiedType: const FullType(bool),
    );
    yield r'verified_at';
    yield serializers.serialize(
      object.verifiedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    WebhookVerificationView object, {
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
    required WebhookVerificationViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'verified':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.verified = valueDes;
          break;
        case r'verified_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.verifiedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WebhookVerificationView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WebhookVerificationViewBuilder();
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
