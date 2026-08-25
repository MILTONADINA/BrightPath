//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_security_settings_dto.g.dart';

/// UpdateSecuritySettingsDto
///
/// Properties:
/// * [requireMfa] - Require MFA for all tenant users
/// * [sessionTimeoutMinutes] - Session timeout in minutes (1–1440)
/// * [passwordMinLength] - Minimum password length (6–128)
/// * [passwordRequireSpecial] - Require a special character
/// * [maxLoginAttempts] - Max failed login attempts (1–20)
/// * [lockoutDurationMinutes] - Account lockout duration in minutes
@BuiltValue()
abstract class UpdateSecuritySettingsDto
    implements
        Built<UpdateSecuritySettingsDto, UpdateSecuritySettingsDtoBuilder> {
  /// Require MFA for all tenant users
  @BuiltValueField(wireName: r'require_mfa')
  bool? get requireMfa;

  /// Session timeout in minutes (1–1440)
  @BuiltValueField(wireName: r'session_timeout_minutes')
  num? get sessionTimeoutMinutes;

  /// Minimum password length (6–128)
  @BuiltValueField(wireName: r'password_min_length')
  num? get passwordMinLength;

  /// Require a special character
  @BuiltValueField(wireName: r'password_require_special')
  bool? get passwordRequireSpecial;

  /// Max failed login attempts (1–20)
  @BuiltValueField(wireName: r'max_login_attempts')
  num? get maxLoginAttempts;

  /// Account lockout duration in minutes
  @BuiltValueField(wireName: r'lockout_duration_minutes')
  num? get lockoutDurationMinutes;

  UpdateSecuritySettingsDto._();

  factory UpdateSecuritySettingsDto([
    void updates(UpdateSecuritySettingsDtoBuilder b),
  ]) = _$UpdateSecuritySettingsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateSecuritySettingsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateSecuritySettingsDto> get serializer =>
      _$UpdateSecuritySettingsDtoSerializer();
}

class _$UpdateSecuritySettingsDtoSerializer
    implements PrimitiveSerializer<UpdateSecuritySettingsDto> {
  @override
  final Iterable<Type> types = const [
    UpdateSecuritySettingsDto,
    _$UpdateSecuritySettingsDto,
  ];

  @override
  final String wireName = r'UpdateSecuritySettingsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateSecuritySettingsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.requireMfa != null) {
      yield r'require_mfa';
      yield serializers.serialize(
        object.requireMfa,
        specifiedType: const FullType(bool),
      );
    }
    if (object.sessionTimeoutMinutes != null) {
      yield r'session_timeout_minutes';
      yield serializers.serialize(
        object.sessionTimeoutMinutes,
        specifiedType: const FullType(num),
      );
    }
    if (object.passwordMinLength != null) {
      yield r'password_min_length';
      yield serializers.serialize(
        object.passwordMinLength,
        specifiedType: const FullType(num),
      );
    }
    if (object.passwordRequireSpecial != null) {
      yield r'password_require_special';
      yield serializers.serialize(
        object.passwordRequireSpecial,
        specifiedType: const FullType(bool),
      );
    }
    if (object.maxLoginAttempts != null) {
      yield r'max_login_attempts';
      yield serializers.serialize(
        object.maxLoginAttempts,
        specifiedType: const FullType(num),
      );
    }
    if (object.lockoutDurationMinutes != null) {
      yield r'lockout_duration_minutes';
      yield serializers.serialize(
        object.lockoutDurationMinutes,
        specifiedType: const FullType(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateSecuritySettingsDto object, {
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
    required UpdateSecuritySettingsDtoBuilder result,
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateSecuritySettingsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateSecuritySettingsDtoBuilder();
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
