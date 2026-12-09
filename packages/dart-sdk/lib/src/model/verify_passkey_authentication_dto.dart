//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'verify_passkey_authentication_dto.g.dart';

/// VerifyPasskeyAuthenticationDto
///
/// Properties:
/// * [ceremonyId]
/// * [credentialId] - Base64url credential identifier
/// * [clientDataJSON] - Base64url clientDataJSON
/// * [authenticatorData] - Base64url authenticatorData
/// * [signature] - Base64url authenticator signature
/// * [userHandle] - Base64url WebAuthn user handle
/// * [authenticatorAttachment]
/// * [clientExtensionResults]
@BuiltValue()
abstract class VerifyPasskeyAuthenticationDto
    implements
        Built<
          VerifyPasskeyAuthenticationDto,
          VerifyPasskeyAuthenticationDtoBuilder
        > {
  @BuiltValueField(wireName: r'ceremonyId')
  String get ceremonyId;

  /// Base64url credential identifier
  @BuiltValueField(wireName: r'credentialId')
  String get credentialId;

  /// Base64url clientDataJSON
  @BuiltValueField(wireName: r'clientDataJSON')
  String get clientDataJSON;

  /// Base64url authenticatorData
  @BuiltValueField(wireName: r'authenticatorData')
  String get authenticatorData;

  /// Base64url authenticator signature
  @BuiltValueField(wireName: r'signature')
  String get signature;

  /// Base64url WebAuthn user handle
  @BuiltValueField(wireName: r'userHandle')
  String? get userHandle;

  @BuiltValueField(wireName: r'authenticatorAttachment')
  VerifyPasskeyAuthenticationDtoAuthenticatorAttachmentEnum?
  get authenticatorAttachment;
  // enum authenticatorAttachmentEnum {  platform,  cross-platform,  };

  @BuiltValueField(wireName: r'clientExtensionResults')
  JsonObject? get clientExtensionResults;

  VerifyPasskeyAuthenticationDto._();

  factory VerifyPasskeyAuthenticationDto([
    void updates(VerifyPasskeyAuthenticationDtoBuilder b),
  ]) = _$VerifyPasskeyAuthenticationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(VerifyPasskeyAuthenticationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<VerifyPasskeyAuthenticationDto> get serializer =>
      _$VerifyPasskeyAuthenticationDtoSerializer();
}

class _$VerifyPasskeyAuthenticationDtoSerializer
    implements PrimitiveSerializer<VerifyPasskeyAuthenticationDto> {
  @override
  final Iterable<Type> types = const [
    VerifyPasskeyAuthenticationDto,
    _$VerifyPasskeyAuthenticationDto,
  ];

  @override
  final String wireName = r'VerifyPasskeyAuthenticationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    VerifyPasskeyAuthenticationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'ceremonyId';
    yield serializers.serialize(
      object.ceremonyId,
      specifiedType: const FullType(String),
    );
    yield r'credentialId';
    yield serializers.serialize(
      object.credentialId,
      specifiedType: const FullType(String),
    );
    yield r'clientDataJSON';
    yield serializers.serialize(
      object.clientDataJSON,
      specifiedType: const FullType(String),
    );
    yield r'authenticatorData';
    yield serializers.serialize(
      object.authenticatorData,
      specifiedType: const FullType(String),
    );
    yield r'signature';
    yield serializers.serialize(
      object.signature,
      specifiedType: const FullType(String),
    );
    if (object.userHandle != null) {
      yield r'userHandle';
      yield serializers.serialize(
        object.userHandle,
        specifiedType: const FullType(String),
      );
    }
    if (object.authenticatorAttachment != null) {
      yield r'authenticatorAttachment';
      yield serializers.serialize(
        object.authenticatorAttachment,
        specifiedType: const FullType(
          VerifyPasskeyAuthenticationDtoAuthenticatorAttachmentEnum,
        ),
      );
    }
    if (object.clientExtensionResults != null) {
      yield r'clientExtensionResults';
      yield serializers.serialize(
        object.clientExtensionResults,
        specifiedType: const FullType(JsonObject),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    VerifyPasskeyAuthenticationDto object, {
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
    required VerifyPasskeyAuthenticationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'ceremonyId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.ceremonyId = valueDes;
          break;
        case r'credentialId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.credentialId = valueDes;
          break;
        case r'clientDataJSON':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.clientDataJSON = valueDes;
          break;
        case r'authenticatorData':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.authenticatorData = valueDes;
          break;
        case r'signature':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.signature = valueDes;
          break;
        case r'userHandle':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.userHandle = valueDes;
          break;
        case r'authenticatorAttachment':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      VerifyPasskeyAuthenticationDtoAuthenticatorAttachmentEnum,
                    ),
                  )
                  as VerifyPasskeyAuthenticationDtoAuthenticatorAttachmentEnum;
          result.authenticatorAttachment = valueDes;
          break;
        case r'clientExtensionResults':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
          result.clientExtensionResults = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  VerifyPasskeyAuthenticationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = VerifyPasskeyAuthenticationDtoBuilder();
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

class VerifyPasskeyAuthenticationDtoAuthenticatorAttachmentEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'platform')
  static const VerifyPasskeyAuthenticationDtoAuthenticatorAttachmentEnum
  platform =
      _$verifyPasskeyAuthenticationDtoAuthenticatorAttachmentEnum_platform;
  @BuiltValueEnumConst(wireName: r'cross-platform')
  static const VerifyPasskeyAuthenticationDtoAuthenticatorAttachmentEnum
  crossPlatform =
      _$verifyPasskeyAuthenticationDtoAuthenticatorAttachmentEnum_crossPlatform;

  static Serializer<VerifyPasskeyAuthenticationDtoAuthenticatorAttachmentEnum>
  get serializer =>
      _$verifyPasskeyAuthenticationDtoAuthenticatorAttachmentEnumSerializer;

  const VerifyPasskeyAuthenticationDtoAuthenticatorAttachmentEnum._(String name)
    : super(name);

  static BuiltSet<VerifyPasskeyAuthenticationDtoAuthenticatorAttachmentEnum>
  get values =>
      _$verifyPasskeyAuthenticationDtoAuthenticatorAttachmentEnumValues;
  static VerifyPasskeyAuthenticationDtoAuthenticatorAttachmentEnum valueOf(
    String name,
  ) => _$verifyPasskeyAuthenticationDtoAuthenticatorAttachmentEnumValueOf(name);
}
