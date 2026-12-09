//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'revoke_issuer_key_dto.g.dart';

/// RevokeIssuerKeyDto
///
/// Properties:
/// * [intentId] - Client idempotency key
/// * [reason] - Reason for revocation
@BuiltValue()
abstract class RevokeIssuerKeyDto
    implements Built<RevokeIssuerKeyDto, RevokeIssuerKeyDtoBuilder> {
  /// Client idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Reason for revocation
  @BuiltValueField(wireName: r'reason')
  String get reason;

  RevokeIssuerKeyDto._();

  factory RevokeIssuerKeyDto([void updates(RevokeIssuerKeyDtoBuilder b)]) =
      _$RevokeIssuerKeyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RevokeIssuerKeyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RevokeIssuerKeyDto> get serializer =>
      _$RevokeIssuerKeyDtoSerializer();
}

class _$RevokeIssuerKeyDtoSerializer
    implements PrimitiveSerializer<RevokeIssuerKeyDto> {
  @override
  final Iterable<Type> types = const [RevokeIssuerKeyDto, _$RevokeIssuerKeyDto];

  @override
  final String wireName = r'RevokeIssuerKeyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RevokeIssuerKeyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RevokeIssuerKeyDto object, {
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
    required RevokeIssuerKeyDtoBuilder result,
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
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RevokeIssuerKeyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RevokeIssuerKeyDtoBuilder();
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
