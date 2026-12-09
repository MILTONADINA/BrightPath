//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/security_settings_enforcement_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'security_settings_response_dto.g.dart';

/// SecuritySettingsResponseDto
///
/// Properties:
/// * [requireMfa]
/// * [sessionTimeoutMinutes]
/// * [passwordMinLength]
/// * [passwordRequireSpecial]
/// * [maxLoginAttempts]
/// * [lockoutDurationMinutes]
/// * [ipWhitelistEnabled]
/// * [enforcement]
@BuiltValue()
abstract class SecuritySettingsResponseDto
    implements
        Built<SecuritySettingsResponseDto, SecuritySettingsResponseDtoBuilder> {
  @BuiltValueField(wireName: r'require_mfa')
  bool get requireMfa;

  @BuiltValueField(wireName: r'session_timeout_minutes')
  num get sessionTimeoutMinutes;

  @BuiltValueField(wireName: r'password_min_length')
  num get passwordMinLength;

  @BuiltValueField(wireName: r'password_require_special')
  bool get passwordRequireSpecial;

  @BuiltValueField(wireName: r'max_login_attempts')
  num get maxLoginAttempts;

  @BuiltValueField(wireName: r'lockout_duration_minutes')
  num get lockoutDurationMinutes;

  @BuiltValueField(wireName: r'ip_whitelist_enabled')
  bool get ipWhitelistEnabled;

  @BuiltValueField(wireName: r'enforcement')
  SecuritySettingsEnforcementDto get enforcement;

  SecuritySettingsResponseDto._();

  factory SecuritySettingsResponseDto([
    void updates(SecuritySettingsResponseDtoBuilder b),
  ]) = _$SecuritySettingsResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SecuritySettingsResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SecuritySettingsResponseDto> get serializer =>
      _$SecuritySettingsResponseDtoSerializer();
}

class _$SecuritySettingsResponseDtoSerializer
    implements PrimitiveSerializer<SecuritySettingsResponseDto> {
  @override
  final Iterable<Type> types = const [
    SecuritySettingsResponseDto,
    _$SecuritySettingsResponseDto,
  ];

  @override
  final String wireName = r'SecuritySettingsResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SecuritySettingsResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'require_mfa';
    yield serializers.serialize(
      object.requireMfa,
      specifiedType: const FullType(bool),
    );
    yield r'session_timeout_minutes';
    yield serializers.serialize(
      object.sessionTimeoutMinutes,
      specifiedType: const FullType(num),
    );
    yield r'password_min_length';
    yield serializers.serialize(
      object.passwordMinLength,
      specifiedType: const FullType(num),
    );
    yield r'password_require_special';
    yield serializers.serialize(
      object.passwordRequireSpecial,
      specifiedType: const FullType(bool),
    );
    yield r'max_login_attempts';
    yield serializers.serialize(
      object.maxLoginAttempts,
      specifiedType: const FullType(num),
    );
    yield r'lockout_duration_minutes';
    yield serializers.serialize(
      object.lockoutDurationMinutes,
      specifiedType: const FullType(num),
    );
    yield r'ip_whitelist_enabled';
    yield serializers.serialize(
      object.ipWhitelistEnabled,
      specifiedType: const FullType(bool),
    );
    yield r'enforcement';
    yield serializers.serialize(
      object.enforcement,
      specifiedType: const FullType(SecuritySettingsEnforcementDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SecuritySettingsResponseDto object, {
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
    required SecuritySettingsResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'require_mfa':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.requireMfa = valueDes;
          break;
        case r'session_timeout_minutes':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.sessionTimeoutMinutes = valueDes;
          break;
        case r'password_min_length':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.passwordMinLength = valueDes;
          break;
        case r'password_require_special':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.passwordRequireSpecial = valueDes;
          break;
        case r'max_login_attempts':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.maxLoginAttempts = valueDes;
          break;
        case r'lockout_duration_minutes':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.lockoutDurationMinutes = valueDes;
          break;
        case r'ip_whitelist_enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.ipWhitelistEnabled = valueDes;
          break;
        case r'enforcement':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SecuritySettingsEnforcementDto,
                    ),
                  )
                  as SecuritySettingsEnforcementDto;
          result.enforcement.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SecuritySettingsResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SecuritySettingsResponseDtoBuilder();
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
