//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'verify_passkey_registration_dto.g.dart';

/// VerifyPasskeyRegistrationDto
///
/// Properties:
/// * [ceremonyId]
/// * [credentialId] - Base64url credential identifier
/// * [clientDataJSON] - Base64url clientDataJSON
/// * [attestationObject] - Base64url attestation object
/// * [authenticatorAttachment]
/// * [transports]
/// * [clientExtensionResults]
@BuiltValue()
abstract class VerifyPasskeyRegistrationDto
    implements
        Built<
          VerifyPasskeyRegistrationDto,
          VerifyPasskeyRegistrationDtoBuilder
        > {
  @BuiltValueField(wireName: r'ceremonyId')
  String get ceremonyId;

  /// Base64url credential identifier
  @BuiltValueField(wireName: r'credentialId')
  String get credentialId;

  /// Base64url clientDataJSON
  @BuiltValueField(wireName: r'clientDataJSON')
  String get clientDataJSON;

  /// Base64url attestation object
  @BuiltValueField(wireName: r'attestationObject')
  String get attestationObject;

  @BuiltValueField(wireName: r'authenticatorAttachment')
  VerifyPasskeyRegistrationDtoAuthenticatorAttachmentEnum?
  get authenticatorAttachment;
  // enum authenticatorAttachmentEnum {  platform,  cross-platform,  };

  @BuiltValueField(wireName: r'transports')
  BuiltList<String>? get transports;

  @BuiltValueField(wireName: r'clientExtensionResults')
  JsonObject? get clientExtensionResults;

  VerifyPasskeyRegistrationDto._();

  factory VerifyPasskeyRegistrationDto([
    void updates(VerifyPasskeyRegistrationDtoBuilder b),
  ]) = _$VerifyPasskeyRegistrationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(VerifyPasskeyRegistrationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<VerifyPasskeyRegistrationDto> get serializer =>
      _$VerifyPasskeyRegistrationDtoSerializer();
}

class _$VerifyPasskeyRegistrationDtoSerializer
    implements PrimitiveSerializer<VerifyPasskeyRegistrationDto> {
  @override
  final Iterable<Type> types = const [
    VerifyPasskeyRegistrationDto,
    _$VerifyPasskeyRegistrationDto,
  ];

  @override
  final String wireName = r'VerifyPasskeyRegistrationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    VerifyPasskeyRegistrationDto object, {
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
    yield r'attestationObject';
    yield serializers.serialize(
      object.attestationObject,
      specifiedType: const FullType(String),
    );
    if (object.authenticatorAttachment != null) {
      yield r'authenticatorAttachment';
      yield serializers.serialize(
        object.authenticatorAttachment,
        specifiedType: const FullType(
          VerifyPasskeyRegistrationDtoAuthenticatorAttachmentEnum,
        ),
      );
    }
    if (object.transports != null) {
      yield r'transports';
      yield serializers.serialize(
        object.transports,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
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
    VerifyPasskeyRegistrationDto object, {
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
    required VerifyPasskeyRegistrationDtoBuilder result,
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
        case r'attestationObject':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.attestationObject = valueDes;
          break;
        case r'authenticatorAttachment':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      VerifyPasskeyRegistrationDtoAuthenticatorAttachmentEnum,
                    ),
                  )
                  as VerifyPasskeyRegistrationDtoAuthenticatorAttachmentEnum;
          result.authenticatorAttachment = valueDes;
          break;
        case r'transports':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.transports.replace(valueDes);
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
  VerifyPasskeyRegistrationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = VerifyPasskeyRegistrationDtoBuilder();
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

class VerifyPasskeyRegistrationDtoAuthenticatorAttachmentEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'platform')
  static const VerifyPasskeyRegistrationDtoAuthenticatorAttachmentEnum
  platform = _$verifyPasskeyRegistrationDtoAuthenticatorAttachmentEnum_platform;
  @BuiltValueEnumConst(wireName: r'cross-platform')
  static const VerifyPasskeyRegistrationDtoAuthenticatorAttachmentEnum
  crossPlatform =
      _$verifyPasskeyRegistrationDtoAuthenticatorAttachmentEnum_crossPlatform;

  static Serializer<VerifyPasskeyRegistrationDtoAuthenticatorAttachmentEnum>
  get serializer =>
      _$verifyPasskeyRegistrationDtoAuthenticatorAttachmentEnumSerializer;

  const VerifyPasskeyRegistrationDtoAuthenticatorAttachmentEnum._(String name)
    : super(name);

  static BuiltSet<VerifyPasskeyRegistrationDtoAuthenticatorAttachmentEnum>
  get values => _$verifyPasskeyRegistrationDtoAuthenticatorAttachmentEnumValues;
  static VerifyPasskeyRegistrationDtoAuthenticatorAttachmentEnum valueOf(
    String name,
  ) => _$verifyPasskeyRegistrationDtoAuthenticatorAttachmentEnumValueOf(name);
}
