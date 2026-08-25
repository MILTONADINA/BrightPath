//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'upsert_sso_settings_dto.g.dart';

/// UpsertSsoSettingsDto
///
/// Properties:
/// * [tenantId] - Ignored — tenant derived server-side
/// * [providerType] - SSO protocol
/// * [provider] - OAuth provider name
/// * [clientId] - OAuth client id
/// * [clientSecret] - OAuth client secret (write-only)
/// * [redirectUri] - OAuth redirect URI
/// * [entityId] - SAML entity id
/// * [ssoUrl] - SAML SSO URL
/// * [certificate] - SAML X.509 certificate
/// * [attributeMapping] - SAML attribute mapping
/// * [isEnabled] - Whether SSO is enabled
@BuiltValue()
abstract class UpsertSsoSettingsDto
    implements Built<UpsertSsoSettingsDto, UpsertSsoSettingsDtoBuilder> {
  /// Ignored — tenant derived server-side
  @BuiltValueField(wireName: r'tenant_id')
  String? get tenantId;

  /// SSO protocol
  @BuiltValueField(wireName: r'provider_type')
  UpsertSsoSettingsDtoProviderTypeEnum get providerType;
  // enum providerTypeEnum {  oauth,  saml,  };

  /// OAuth provider name
  @BuiltValueField(wireName: r'provider')
  String? get provider;

  /// OAuth client id
  @BuiltValueField(wireName: r'client_id')
  String? get clientId;

  /// OAuth client secret (write-only)
  @BuiltValueField(wireName: r'client_secret')
  String? get clientSecret;

  /// OAuth redirect URI
  @BuiltValueField(wireName: r'redirect_uri')
  String? get redirectUri;

  /// SAML entity id
  @BuiltValueField(wireName: r'entity_id')
  String? get entityId;

  /// SAML SSO URL
  @BuiltValueField(wireName: r'sso_url')
  String? get ssoUrl;

  /// SAML X.509 certificate
  @BuiltValueField(wireName: r'certificate')
  String? get certificate;

  /// SAML attribute mapping
  @BuiltValueField(wireName: r'attribute_mapping')
  JsonObject? get attributeMapping;

  /// Whether SSO is enabled
  @BuiltValueField(wireName: r'is_enabled')
  bool? get isEnabled;

  UpsertSsoSettingsDto._();

  factory UpsertSsoSettingsDto([void updates(UpsertSsoSettingsDtoBuilder b)]) =
      _$UpsertSsoSettingsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpsertSsoSettingsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpsertSsoSettingsDto> get serializer =>
      _$UpsertSsoSettingsDtoSerializer();
}

class _$UpsertSsoSettingsDtoSerializer
    implements PrimitiveSerializer<UpsertSsoSettingsDto> {
  @override
  final Iterable<Type> types = const [
    UpsertSsoSettingsDto,
    _$UpsertSsoSettingsDto,
  ];

  @override
  final String wireName = r'UpsertSsoSettingsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpsertSsoSettingsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.tenantId != null) {
      yield r'tenant_id';
      yield serializers.serialize(
        object.tenantId,
        specifiedType: const FullType(String),
      );
    }
    yield r'provider_type';
    yield serializers.serialize(
      object.providerType,
      specifiedType: const FullType(UpsertSsoSettingsDtoProviderTypeEnum),
    );
    if (object.provider != null) {
      yield r'provider';
      yield serializers.serialize(
        object.provider,
        specifiedType: const FullType(String),
      );
    }
    if (object.clientId != null) {
      yield r'client_id';
      yield serializers.serialize(
        object.clientId,
        specifiedType: const FullType(String),
      );
    }
    if (object.clientSecret != null) {
      yield r'client_secret';
      yield serializers.serialize(
        object.clientSecret,
        specifiedType: const FullType(String),
      );
    }
    if (object.redirectUri != null) {
      yield r'redirect_uri';
      yield serializers.serialize(
        object.redirectUri,
        specifiedType: const FullType(String),
      );
    }
    if (object.entityId != null) {
      yield r'entity_id';
      yield serializers.serialize(
        object.entityId,
        specifiedType: const FullType(String),
      );
    }
    if (object.ssoUrl != null) {
      yield r'sso_url';
      yield serializers.serialize(
        object.ssoUrl,
        specifiedType: const FullType(String),
      );
    }
    if (object.certificate != null) {
      yield r'certificate';
      yield serializers.serialize(
        object.certificate,
        specifiedType: const FullType(String),
      );
    }
    if (object.attributeMapping != null) {
      yield r'attribute_mapping';
      yield serializers.serialize(
        object.attributeMapping,
        specifiedType: const FullType(JsonObject),
      );
    }
    if (object.isEnabled != null) {
      yield r'is_enabled';
      yield serializers.serialize(
        object.isEnabled,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpsertSsoSettingsDto object, {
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
    required UpsertSsoSettingsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'provider_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UpsertSsoSettingsDtoProviderTypeEnum,
                    ),
                  )
                  as UpsertSsoSettingsDtoProviderTypeEnum;
          result.providerType = valueDes;
          break;
        case r'provider':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.provider = valueDes;
          break;
        case r'client_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.clientId = valueDes;
          break;
        case r'client_secret':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.clientSecret = valueDes;
          break;
        case r'redirect_uri':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.redirectUri = valueDes;
          break;
        case r'entity_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.entityId = valueDes;
          break;
        case r'sso_url':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.ssoUrl = valueDes;
          break;
        case r'certificate':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.certificate = valueDes;
          break;
        case r'attribute_mapping':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
          result.attributeMapping = valueDes;
          break;
        case r'is_enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isEnabled = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpsertSsoSettingsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpsertSsoSettingsDtoBuilder();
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

class UpsertSsoSettingsDtoProviderTypeEnum extends EnumClass {
  /// SSO protocol
  @BuiltValueEnumConst(wireName: r'oauth')
  static const UpsertSsoSettingsDtoProviderTypeEnum oauth =
      _$upsertSsoSettingsDtoProviderTypeEnum_oauth;

  /// SSO protocol
  @BuiltValueEnumConst(wireName: r'saml')
  static const UpsertSsoSettingsDtoProviderTypeEnum saml =
      _$upsertSsoSettingsDtoProviderTypeEnum_saml;

  static Serializer<UpsertSsoSettingsDtoProviderTypeEnum> get serializer =>
      _$upsertSsoSettingsDtoProviderTypeEnumSerializer;

  const UpsertSsoSettingsDtoProviderTypeEnum._(String name) : super(name);

  static BuiltSet<UpsertSsoSettingsDtoProviderTypeEnum> get values =>
      _$upsertSsoSettingsDtoProviderTypeEnumValues;
  static UpsertSsoSettingsDtoProviderTypeEnum valueOf(String name) =>
      _$upsertSsoSettingsDtoProviderTypeEnumValueOf(name);
}
