//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'register_issuer_key_dto.g.dart';

/// RegisterIssuerKeyDto
///
/// Properties:
/// * [intentId] - Client idempotency key
/// * [issuerId] - Transcript issuer identifier
/// * [publicKeyPem] - Ed25519 public key in PEM (SubjectPublicKeyInfo). Private keys are refused.
/// * [custodyRef] - Opaque reference resolved only by the signing operation (for example transcript.issuer.v1). Never key material.
@BuiltValue()
abstract class RegisterIssuerKeyDto
    implements Built<RegisterIssuerKeyDto, RegisterIssuerKeyDtoBuilder> {
  /// Client idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Transcript issuer identifier
  @BuiltValueField(wireName: r'issuer_id')
  String get issuerId;

  /// Ed25519 public key in PEM (SubjectPublicKeyInfo). Private keys are refused.
  @BuiltValueField(wireName: r'public_key_pem')
  String get publicKeyPem;

  /// Opaque reference resolved only by the signing operation (for example transcript.issuer.v1). Never key material.
  @BuiltValueField(wireName: r'custody_ref')
  String get custodyRef;

  RegisterIssuerKeyDto._();

  factory RegisterIssuerKeyDto([void updates(RegisterIssuerKeyDtoBuilder b)]) =
      _$RegisterIssuerKeyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RegisterIssuerKeyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RegisterIssuerKeyDto> get serializer =>
      _$RegisterIssuerKeyDtoSerializer();
}

class _$RegisterIssuerKeyDtoSerializer
    implements PrimitiveSerializer<RegisterIssuerKeyDto> {
  @override
  final Iterable<Type> types = const [
    RegisterIssuerKeyDto,
    _$RegisterIssuerKeyDto,
  ];

  @override
  final String wireName = r'RegisterIssuerKeyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RegisterIssuerKeyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'issuer_id';
    yield serializers.serialize(
      object.issuerId,
      specifiedType: const FullType(String),
    );
    yield r'public_key_pem';
    yield serializers.serialize(
      object.publicKeyPem,
      specifiedType: const FullType(String),
    );
    yield r'custody_ref';
    yield serializers.serialize(
      object.custodyRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RegisterIssuerKeyDto object, {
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
    required RegisterIssuerKeyDtoBuilder result,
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
        case r'issuer_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.issuerId = valueDes;
          break;
        case r'public_key_pem':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.publicKeyPem = valueDes;
          break;
        case r'custody_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.custodyRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RegisterIssuerKeyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RegisterIssuerKeyDtoBuilder();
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
