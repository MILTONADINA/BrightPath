//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'web_native_credentials_revoke_dto.g.dart';

/// WebNativeCredentialsRevokeDto
///
/// Properties:
/// * [intentId] - Client intent id. Sent together with the Idempotency-Key header; a replay after success returns the first outcome.
@BuiltValue()
abstract class WebNativeCredentialsRevokeDto
    implements
        Built<
          WebNativeCredentialsRevokeDto,
          WebNativeCredentialsRevokeDtoBuilder
        > {
  /// Client intent id. Sent together with the Idempotency-Key header; a replay after success returns the first outcome.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  WebNativeCredentialsRevokeDto._();

  factory WebNativeCredentialsRevokeDto([
    void updates(WebNativeCredentialsRevokeDtoBuilder b),
  ]) = _$WebNativeCredentialsRevokeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WebNativeCredentialsRevokeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WebNativeCredentialsRevokeDto> get serializer =>
      _$WebNativeCredentialsRevokeDtoSerializer();
}

class _$WebNativeCredentialsRevokeDtoSerializer
    implements PrimitiveSerializer<WebNativeCredentialsRevokeDto> {
  @override
  final Iterable<Type> types = const [
    WebNativeCredentialsRevokeDto,
    _$WebNativeCredentialsRevokeDto,
  ];

  @override
  final String wireName = r'WebNativeCredentialsRevokeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WebNativeCredentialsRevokeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    WebNativeCredentialsRevokeDto object, {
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
    required WebNativeCredentialsRevokeDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
  WebNativeCredentialsRevokeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WebNativeCredentialsRevokeDtoBuilder();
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
