//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/passkey_relying_party_dto.dart';
import 'package:brightpath_api/src/model/passkey_credential_descriptor_dto.dart';
import 'package:brightpath_api/src/model/passkey_user_entity_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/passkey_algorithm_dto.dart';
import 'package:brightpath_api/src/model/passkey_authenticator_selection_dto.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'passkey_registration_public_key_dto.g.dart';

/// PasskeyRegistrationPublicKeyDto
///
/// Properties:
/// * [challenge]
/// * [rp]
/// * [user]
/// * [pubKeyCredParams]
/// * [excludeCredentials]
/// * [authenticatorSelection]
/// * [timeout]
/// * [attestation]
/// * [extensions] - WebAuthn client extension inputs (for example credProps)
/// * [hints] - WebAuthn hints
@BuiltValue()
abstract class PasskeyRegistrationPublicKeyDto
    implements
        Built<
          PasskeyRegistrationPublicKeyDto,
          PasskeyRegistrationPublicKeyDtoBuilder
        > {
  @BuiltValueField(wireName: r'challenge')
  String get challenge;

  @BuiltValueField(wireName: r'rp')
  PasskeyRelyingPartyDto get rp;

  @BuiltValueField(wireName: r'user')
  PasskeyUserEntityDto get user;

  @BuiltValueField(wireName: r'pubKeyCredParams')
  BuiltList<PasskeyAlgorithmDto> get pubKeyCredParams;

  @BuiltValueField(wireName: r'excludeCredentials')
  BuiltList<PasskeyCredentialDescriptorDto>? get excludeCredentials;

  @BuiltValueField(wireName: r'authenticatorSelection')
  PasskeyAuthenticatorSelectionDto? get authenticatorSelection;

  @BuiltValueField(wireName: r'timeout')
  num? get timeout;

  @BuiltValueField(wireName: r'attestation')
  PasskeyRegistrationPublicKeyDtoAttestationEnum? get attestation;
  // enum attestationEnum {  none,  direct,  enterprise,  };

  /// WebAuthn client extension inputs (for example credProps)
  @BuiltValueField(wireName: r'extensions')
  JsonObject? get extensions;

  /// WebAuthn hints
  @BuiltValueField(wireName: r'hints')
  BuiltList<String>? get hints;

  PasskeyRegistrationPublicKeyDto._();

  factory PasskeyRegistrationPublicKeyDto([
    void updates(PasskeyRegistrationPublicKeyDtoBuilder b),
  ]) = _$PasskeyRegistrationPublicKeyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PasskeyRegistrationPublicKeyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PasskeyRegistrationPublicKeyDto> get serializer =>
      _$PasskeyRegistrationPublicKeyDtoSerializer();
}

class _$PasskeyRegistrationPublicKeyDtoSerializer
    implements PrimitiveSerializer<PasskeyRegistrationPublicKeyDto> {
  @override
  final Iterable<Type> types = const [
    PasskeyRegistrationPublicKeyDto,
    _$PasskeyRegistrationPublicKeyDto,
  ];

  @override
  final String wireName = r'PasskeyRegistrationPublicKeyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PasskeyRegistrationPublicKeyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'challenge';
    yield serializers.serialize(
      object.challenge,
      specifiedType: const FullType(String),
    );
    yield r'rp';
    yield serializers.serialize(
      object.rp,
      specifiedType: const FullType(PasskeyRelyingPartyDto),
    );
    yield r'user';
    yield serializers.serialize(
      object.user,
      specifiedType: const FullType(PasskeyUserEntityDto),
    );
    yield r'pubKeyCredParams';
    yield serializers.serialize(
      object.pubKeyCredParams,
      specifiedType: const FullType(BuiltList, [FullType(PasskeyAlgorithmDto)]),
    );
    if (object.excludeCredentials != null) {
      yield r'excludeCredentials';
      yield serializers.serialize(
        object.excludeCredentials,
        specifiedType: const FullType(BuiltList, [
          FullType(PasskeyCredentialDescriptorDto),
        ]),
      );
    }
    if (object.authenticatorSelection != null) {
      yield r'authenticatorSelection';
      yield serializers.serialize(
        object.authenticatorSelection,
        specifiedType: const FullType(PasskeyAuthenticatorSelectionDto),
      );
    }
    if (object.timeout != null) {
      yield r'timeout';
      yield serializers.serialize(
        object.timeout,
        specifiedType: const FullType(num),
      );
    }
    if (object.attestation != null) {
      yield r'attestation';
      yield serializers.serialize(
        object.attestation,
        specifiedType: const FullType(
          PasskeyRegistrationPublicKeyDtoAttestationEnum,
        ),
      );
    }
    if (object.extensions != null) {
      yield r'extensions';
      yield serializers.serialize(
        object.extensions,
        specifiedType: const FullType(JsonObject),
      );
    }
    if (object.hints != null) {
      yield r'hints';
      yield serializers.serialize(
        object.hints,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    PasskeyRegistrationPublicKeyDto object, {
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
    required PasskeyRegistrationPublicKeyDtoBuilder result,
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
        case r'rp':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(PasskeyRelyingPartyDto),
                  )
                  as PasskeyRelyingPartyDto;
          result.rp.replace(valueDes);
          break;
        case r'user':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(PasskeyUserEntityDto),
                  )
                  as PasskeyUserEntityDto;
          result.user.replace(valueDes);
          break;
        case r'pubKeyCredParams':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(PasskeyAlgorithmDto),
                    ]),
                  )
                  as BuiltList<PasskeyAlgorithmDto>;
          result.pubKeyCredParams.replace(valueDes);
          break;
        case r'excludeCredentials':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(PasskeyCredentialDescriptorDto),
                    ]),
                  )
                  as BuiltList<PasskeyCredentialDescriptorDto>;
          result.excludeCredentials.replace(valueDes);
          break;
        case r'authenticatorSelection':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PasskeyAuthenticatorSelectionDto,
                    ),
                  )
                  as PasskeyAuthenticatorSelectionDto;
          result.authenticatorSelection.replace(valueDes);
          break;
        case r'timeout':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.timeout = valueDes;
          break;
        case r'attestation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PasskeyRegistrationPublicKeyDtoAttestationEnum,
                    ),
                  )
                  as PasskeyRegistrationPublicKeyDtoAttestationEnum;
          result.attestation = valueDes;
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
        case r'hints':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.hints.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PasskeyRegistrationPublicKeyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PasskeyRegistrationPublicKeyDtoBuilder();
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

class PasskeyRegistrationPublicKeyDtoAttestationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'none')
  static const PasskeyRegistrationPublicKeyDtoAttestationEnum none =
      _$passkeyRegistrationPublicKeyDtoAttestationEnum_none;
  @BuiltValueEnumConst(wireName: r'direct')
  static const PasskeyRegistrationPublicKeyDtoAttestationEnum direct =
      _$passkeyRegistrationPublicKeyDtoAttestationEnum_direct;
  @BuiltValueEnumConst(wireName: r'enterprise')
  static const PasskeyRegistrationPublicKeyDtoAttestationEnum enterprise =
      _$passkeyRegistrationPublicKeyDtoAttestationEnum_enterprise;

  static Serializer<PasskeyRegistrationPublicKeyDtoAttestationEnum>
  get serializer => _$passkeyRegistrationPublicKeyDtoAttestationEnumSerializer;

  const PasskeyRegistrationPublicKeyDtoAttestationEnum._(String name)
    : super(name);

  static BuiltSet<PasskeyRegistrationPublicKeyDtoAttestationEnum> get values =>
      _$passkeyRegistrationPublicKeyDtoAttestationEnumValues;
  static PasskeyRegistrationPublicKeyDtoAttestationEnum valueOf(String name) =>
      _$passkeyRegistrationPublicKeyDtoAttestationEnumValueOf(name);
}
