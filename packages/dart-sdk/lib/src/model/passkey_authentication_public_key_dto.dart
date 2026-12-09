//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/passkey_credential_descriptor_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'passkey_authentication_public_key_dto.g.dart';

/// PasskeyAuthenticationPublicKeyDto
///
/// Properties:
/// * [challenge]
/// * [rpId]
/// * [userVerification]
/// * [timeout]
/// * [allowCredentials]
/// * [extensions] - WebAuthn client extension inputs, when any
@BuiltValue()
abstract class PasskeyAuthenticationPublicKeyDto
    implements
        Built<
          PasskeyAuthenticationPublicKeyDto,
          PasskeyAuthenticationPublicKeyDtoBuilder
        > {
  @BuiltValueField(wireName: r'challenge')
  String get challenge;

  @BuiltValueField(wireName: r'rpId')
  String get rpId;

  @BuiltValueField(wireName: r'userVerification')
  PasskeyAuthenticationPublicKeyDtoUserVerificationEnum get userVerification;
  // enum userVerificationEnum {  required,  };

  @BuiltValueField(wireName: r'timeout')
  num? get timeout;

  @BuiltValueField(wireName: r'allowCredentials')
  BuiltList<PasskeyCredentialDescriptorDto> get allowCredentials;

  /// WebAuthn client extension inputs, when any
  @BuiltValueField(wireName: r'extensions')
  JsonObject? get extensions;

  PasskeyAuthenticationPublicKeyDto._();

  factory PasskeyAuthenticationPublicKeyDto([
    void updates(PasskeyAuthenticationPublicKeyDtoBuilder b),
  ]) = _$PasskeyAuthenticationPublicKeyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PasskeyAuthenticationPublicKeyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PasskeyAuthenticationPublicKeyDto> get serializer =>
      _$PasskeyAuthenticationPublicKeyDtoSerializer();
}

class _$PasskeyAuthenticationPublicKeyDtoSerializer
    implements PrimitiveSerializer<PasskeyAuthenticationPublicKeyDto> {
  @override
  final Iterable<Type> types = const [
    PasskeyAuthenticationPublicKeyDto,
    _$PasskeyAuthenticationPublicKeyDto,
  ];

  @override
  final String wireName = r'PasskeyAuthenticationPublicKeyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PasskeyAuthenticationPublicKeyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'challenge';
    yield serializers.serialize(
      object.challenge,
      specifiedType: const FullType(String),
    );
    yield r'rpId';
    yield serializers.serialize(
      object.rpId,
      specifiedType: const FullType(String),
    );
    yield r'userVerification';
    yield serializers.serialize(
      object.userVerification,
      specifiedType: const FullType(
        PasskeyAuthenticationPublicKeyDtoUserVerificationEnum,
      ),
    );
    if (object.timeout != null) {
      yield r'timeout';
      yield serializers.serialize(
        object.timeout,
        specifiedType: const FullType(num),
      );
    }
    yield r'allowCredentials';
    yield serializers.serialize(
      object.allowCredentials,
      specifiedType: const FullType(BuiltList, [
        FullType(PasskeyCredentialDescriptorDto),
      ]),
    );
    if (object.extensions != null) {
      yield r'extensions';
      yield serializers.serialize(
        object.extensions,
        specifiedType: const FullType(JsonObject),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    PasskeyAuthenticationPublicKeyDto object, {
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
    required PasskeyAuthenticationPublicKeyDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'challenge':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.challenge = valueDes;
          break;
        case r'rpId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.rpId = valueDes;
          break;
        case r'userVerification':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PasskeyAuthenticationPublicKeyDtoUserVerificationEnum,
                    ),
                  )
                  as PasskeyAuthenticationPublicKeyDtoUserVerificationEnum;
          result.userVerification = valueDes;
          break;
        case r'timeout':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.timeout = valueDes;
          break;
        case r'allowCredentials':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(PasskeyCredentialDescriptorDto),
                    ]),
                  )
                  as BuiltList<PasskeyCredentialDescriptorDto>;
          result.allowCredentials.replace(valueDes);
          break;
        case r'extensions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
          result.extensions = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PasskeyAuthenticationPublicKeyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PasskeyAuthenticationPublicKeyDtoBuilder();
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

class PasskeyAuthenticationPublicKeyDtoUserVerificationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'required')
  static const PasskeyAuthenticationPublicKeyDtoUserVerificationEnum required_ =
      _$passkeyAuthenticationPublicKeyDtoUserVerificationEnum_required_;

  static Serializer<PasskeyAuthenticationPublicKeyDtoUserVerificationEnum>
  get serializer =>
      _$passkeyAuthenticationPublicKeyDtoUserVerificationEnumSerializer;

  const PasskeyAuthenticationPublicKeyDtoUserVerificationEnum._(String name)
    : super(name);

  static BuiltSet<PasskeyAuthenticationPublicKeyDtoUserVerificationEnum>
  get values => _$passkeyAuthenticationPublicKeyDtoUserVerificationEnumValues;
  static PasskeyAuthenticationPublicKeyDtoUserVerificationEnum valueOf(
    String name,
  ) => _$passkeyAuthenticationPublicKeyDtoUserVerificationEnumValueOf(name);
}
