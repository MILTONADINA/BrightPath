//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'upsert_email_settings_dto.g.dart';

/// UpsertEmailSettingsDto
///
/// Properties:
/// * [tenantId] - Ignored — tenant derived server-side
/// * [provider] - Email provider
/// * [smtpHost] - SMTP host
/// * [smtpPort] - SMTP port
/// * [smtpUsername] - SMTP username
/// * [smtpPassword] - SMTP password (write-only)
/// * [fromEmail] - From email address
/// * [fromName] - From display name
/// * [useTls] - Use STARTTLS
/// * [useSsl] - Use implicit SSL
/// * [isEnabled] - Whether email delivery is enabled
@BuiltValue()
abstract class UpsertEmailSettingsDto
    implements Built<UpsertEmailSettingsDto, UpsertEmailSettingsDtoBuilder> {
  /// Ignored — tenant derived server-side
  @BuiltValueField(wireName: r'tenant_id')
  String? get tenantId;

  /// Email provider
  @BuiltValueField(wireName: r'provider')
  String get provider;

  /// SMTP host
  @BuiltValueField(wireName: r'smtp_host')
  String? get smtpHost;

  /// SMTP port
  @BuiltValueField(wireName: r'smtp_port')
  num? get smtpPort;

  /// SMTP username
  @BuiltValueField(wireName: r'smtp_username')
  String? get smtpUsername;

  /// SMTP password (write-only)
  @BuiltValueField(wireName: r'smtp_password')
  String? get smtpPassword;

  /// From email address
  @BuiltValueField(wireName: r'from_email')
  String? get fromEmail;

  /// From display name
  @BuiltValueField(wireName: r'from_name')
  String? get fromName;

  /// Use STARTTLS
  @BuiltValueField(wireName: r'use_tls')
  bool? get useTls;

  /// Use implicit SSL
  @BuiltValueField(wireName: r'use_ssl')
  bool? get useSsl;

  /// Whether email delivery is enabled
  @BuiltValueField(wireName: r'is_enabled')
  bool? get isEnabled;

  UpsertEmailSettingsDto._();

  factory UpsertEmailSettingsDto([
    void updates(UpsertEmailSettingsDtoBuilder b),
  ]) = _$UpsertEmailSettingsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpsertEmailSettingsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpsertEmailSettingsDto> get serializer =>
      _$UpsertEmailSettingsDtoSerializer();
}

class _$UpsertEmailSettingsDtoSerializer
    implements PrimitiveSerializer<UpsertEmailSettingsDto> {
  @override
  final Iterable<Type> types = const [
    UpsertEmailSettingsDto,
    _$UpsertEmailSettingsDto,
  ];

  @override
  final String wireName = r'UpsertEmailSettingsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpsertEmailSettingsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.tenantId != null) {
      yield r'tenant_id';
      yield serializers.serialize(
        object.tenantId,
        specifiedType: const FullType(String),
      );
    }
    yield r'provider';
    yield serializers.serialize(
      object.provider,
      specifiedType: const FullType(String),
    );
    if (object.smtpHost != null) {
      yield r'smtp_host';
      yield serializers.serialize(
        object.smtpHost,
        specifiedType: const FullType(String),
      );
    }
    if (object.smtpPort != null) {
      yield r'smtp_port';
      yield serializers.serialize(
        object.smtpPort,
        specifiedType: const FullType(num),
      );
    }
    if (object.smtpUsername != null) {
      yield r'smtp_username';
      yield serializers.serialize(
        object.smtpUsername,
        specifiedType: const FullType(String),
      );
    }
    if (object.smtpPassword != null) {
      yield r'smtp_password';
      yield serializers.serialize(
        object.smtpPassword,
        specifiedType: const FullType(String),
      );
    }
    if (object.fromEmail != null) {
      yield r'from_email';
      yield serializers.serialize(
        object.fromEmail,
        specifiedType: const FullType(String),
      );
    }
    if (object.fromName != null) {
      yield r'from_name';
      yield serializers.serialize(
        object.fromName,
        specifiedType: const FullType(String),
      );
    }
    if (object.useTls != null) {
      yield r'use_tls';
      yield serializers.serialize(
        object.useTls,
        specifiedType: const FullType(bool),
      );
    }
    if (object.useSsl != null) {
      yield r'use_ssl';
      yield serializers.serialize(
        object.useSsl,
        specifiedType: const FullType(bool),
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
    UpsertEmailSettingsDto object, {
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
    required UpsertEmailSettingsDtoBuilder result,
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
        case r'provider':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.provider = valueDes;
          break;
        case r'smtp_host':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.smtpHost = valueDes;
          break;
        case r'smtp_port':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.smtpPort = valueDes;
          break;
        case r'smtp_username':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.smtpUsername = valueDes;
          break;
        case r'smtp_password':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.smtpPassword = valueDes;
          break;
        case r'from_email':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.fromEmail = valueDes;
          break;
        case r'from_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.fromName = valueDes;
          break;
        case r'use_tls':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.useTls = valueDes;
          break;
        case r'use_ssl':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.useSsl = valueDes;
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
  UpsertEmailSettingsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpsertEmailSettingsDtoBuilder();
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
