//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_user_security_preferences_dto.g.dart';

/// UpdateUserSecurityPreferencesDto
///
/// Properties:
/// * [twoFactorEnabled] - Enable two-factor authentication
/// * [twoFactorMethod] - Preferred 2FA method
/// * [sessionTimeoutMinutes] - Session timeout in minutes (1–1440)
/// * [autoLogoutEnabled] - Auto log out after session timeout
/// * [rememberDeviceEnabled] - Remember this device
/// * [profileVisibility] - Profile visibility
/// * [dataSharingEnabled] - Allow anonymized data sharing
/// * [analyticsTrackingEnabled] - Allow usage analytics tracking
/// * [loginAlertsEnabled] - Notify on new login
/// * [passwordChangeAlertsEnabled] - Notify on password change
/// * [securityAlertsEnabled] - Notify on security events
@BuiltValue()
abstract class UpdateUserSecurityPreferencesDto
    implements
        Built<
          UpdateUserSecurityPreferencesDto,
          UpdateUserSecurityPreferencesDtoBuilder
        > {
  /// Enable two-factor authentication
  @BuiltValueField(wireName: r'two_factor_enabled')
  bool? get twoFactorEnabled;

  /// Preferred 2FA method
  @BuiltValueField(wireName: r'two_factor_method')
  UpdateUserSecurityPreferencesDtoTwoFactorMethodEnum? get twoFactorMethod;
  // enum twoFactorMethodEnum {  sms,  email,  authenticator,  };

  /// Session timeout in minutes (1–1440)
  @BuiltValueField(wireName: r'session_timeout_minutes')
  num? get sessionTimeoutMinutes;

  /// Auto log out after session timeout
  @BuiltValueField(wireName: r'auto_logout_enabled')
  bool? get autoLogoutEnabled;

  /// Remember this device
  @BuiltValueField(wireName: r'remember_device_enabled')
  bool? get rememberDeviceEnabled;

  /// Profile visibility
  @BuiltValueField(wireName: r'profile_visibility')
  UpdateUserSecurityPreferencesDtoProfileVisibilityEnum? get profileVisibility;
  // enum profileVisibilityEnum {  private,  school,  public,  };

  /// Allow anonymized data sharing
  @BuiltValueField(wireName: r'data_sharing_enabled')
  bool? get dataSharingEnabled;

  /// Allow usage analytics tracking
  @BuiltValueField(wireName: r'analytics_tracking_enabled')
  bool? get analyticsTrackingEnabled;

  /// Notify on new login
  @BuiltValueField(wireName: r'login_alerts_enabled')
  bool? get loginAlertsEnabled;

  /// Notify on password change
  @BuiltValueField(wireName: r'password_change_alerts_enabled')
  bool? get passwordChangeAlertsEnabled;

  /// Notify on security events
  @BuiltValueField(wireName: r'security_alerts_enabled')
  bool? get securityAlertsEnabled;

  UpdateUserSecurityPreferencesDto._();

  factory UpdateUserSecurityPreferencesDto([
    void updates(UpdateUserSecurityPreferencesDtoBuilder b),
  ]) = _$UpdateUserSecurityPreferencesDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateUserSecurityPreferencesDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateUserSecurityPreferencesDto> get serializer =>
      _$UpdateUserSecurityPreferencesDtoSerializer();
}

class _$UpdateUserSecurityPreferencesDtoSerializer
    implements PrimitiveSerializer<UpdateUserSecurityPreferencesDto> {
  @override
  final Iterable<Type> types = const [
    UpdateUserSecurityPreferencesDto,
    _$UpdateUserSecurityPreferencesDto,
  ];

  @override
  final String wireName = r'UpdateUserSecurityPreferencesDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateUserSecurityPreferencesDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.twoFactorEnabled != null) {
      yield r'two_factor_enabled';
      yield serializers.serialize(
        object.twoFactorEnabled,
        specifiedType: const FullType(bool),
      );
    }
    if (object.twoFactorMethod != null) {
      yield r'two_factor_method';
      yield serializers.serialize(
        object.twoFactorMethod,
        specifiedType: const FullType(
          UpdateUserSecurityPreferencesDtoTwoFactorMethodEnum,
        ),
      );
    }
    if (object.sessionTimeoutMinutes != null) {
      yield r'session_timeout_minutes';
      yield serializers.serialize(
        object.sessionTimeoutMinutes,
        specifiedType: const FullType(num),
      );
    }
    if (object.autoLogoutEnabled != null) {
      yield r'auto_logout_enabled';
      yield serializers.serialize(
        object.autoLogoutEnabled,
        specifiedType: const FullType(bool),
      );
    }
    if (object.rememberDeviceEnabled != null) {
      yield r'remember_device_enabled';
      yield serializers.serialize(
        object.rememberDeviceEnabled,
        specifiedType: const FullType(bool),
      );
    }
    if (object.profileVisibility != null) {
      yield r'profile_visibility';
      yield serializers.serialize(
        object.profileVisibility,
        specifiedType: const FullType(
          UpdateUserSecurityPreferencesDtoProfileVisibilityEnum,
        ),
      );
    }
    if (object.dataSharingEnabled != null) {
      yield r'data_sharing_enabled';
      yield serializers.serialize(
        object.dataSharingEnabled,
        specifiedType: const FullType(bool),
      );
    }
    if (object.analyticsTrackingEnabled != null) {
      yield r'analytics_tracking_enabled';
      yield serializers.serialize(
        object.analyticsTrackingEnabled,
        specifiedType: const FullType(bool),
      );
    }
    if (object.loginAlertsEnabled != null) {
      yield r'login_alerts_enabled';
      yield serializers.serialize(
        object.loginAlertsEnabled,
        specifiedType: const FullType(bool),
      );
    }
    if (object.passwordChangeAlertsEnabled != null) {
      yield r'password_change_alerts_enabled';
      yield serializers.serialize(
        object.passwordChangeAlertsEnabled,
        specifiedType: const FullType(bool),
      );
    }
    if (object.securityAlertsEnabled != null) {
      yield r'security_alerts_enabled';
      yield serializers.serialize(
        object.securityAlertsEnabled,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateUserSecurityPreferencesDto object, {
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
    required UpdateUserSecurityPreferencesDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'two_factor_enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.twoFactorEnabled = valueDes;
          break;
        case r'two_factor_method':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UpdateUserSecurityPreferencesDtoTwoFactorMethodEnum,
                    ),
                  )
                  as UpdateUserSecurityPreferencesDtoTwoFactorMethodEnum;
          result.twoFactorMethod = valueDes;
          break;
        case r'session_timeout_minutes':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.sessionTimeoutMinutes = valueDes;
          break;
        case r'auto_logout_enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.autoLogoutEnabled = valueDes;
          break;
        case r'remember_device_enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.rememberDeviceEnabled = valueDes;
          break;
        case r'profile_visibility':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UpdateUserSecurityPreferencesDtoProfileVisibilityEnum,
                    ),
                  )
                  as UpdateUserSecurityPreferencesDtoProfileVisibilityEnum;
          result.profileVisibility = valueDes;
          break;
        case r'data_sharing_enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.dataSharingEnabled = valueDes;
          break;
        case r'analytics_tracking_enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.analyticsTrackingEnabled = valueDes;
          break;
        case r'login_alerts_enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.loginAlertsEnabled = valueDes;
          break;
        case r'password_change_alerts_enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.passwordChangeAlertsEnabled = valueDes;
          break;
        case r'security_alerts_enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.securityAlertsEnabled = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateUserSecurityPreferencesDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateUserSecurityPreferencesDtoBuilder();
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

class UpdateUserSecurityPreferencesDtoTwoFactorMethodEnum extends EnumClass {
  /// Preferred 2FA method
  @BuiltValueEnumConst(wireName: r'sms')
  static const UpdateUserSecurityPreferencesDtoTwoFactorMethodEnum sms =
      _$updateUserSecurityPreferencesDtoTwoFactorMethodEnum_sms;

  /// Preferred 2FA method
  @BuiltValueEnumConst(wireName: r'email')
  static const UpdateUserSecurityPreferencesDtoTwoFactorMethodEnum email =
      _$updateUserSecurityPreferencesDtoTwoFactorMethodEnum_email;

  /// Preferred 2FA method
  @BuiltValueEnumConst(wireName: r'authenticator')
  static const UpdateUserSecurityPreferencesDtoTwoFactorMethodEnum
  authenticator =
      _$updateUserSecurityPreferencesDtoTwoFactorMethodEnum_authenticator;

  static Serializer<UpdateUserSecurityPreferencesDtoTwoFactorMethodEnum>
  get serializer =>
      _$updateUserSecurityPreferencesDtoTwoFactorMethodEnumSerializer;

  const UpdateUserSecurityPreferencesDtoTwoFactorMethodEnum._(String name)
    : super(name);

  static BuiltSet<UpdateUserSecurityPreferencesDtoTwoFactorMethodEnum>
  get values => _$updateUserSecurityPreferencesDtoTwoFactorMethodEnumValues;
  static UpdateUserSecurityPreferencesDtoTwoFactorMethodEnum valueOf(
    String name,
  ) => _$updateUserSecurityPreferencesDtoTwoFactorMethodEnumValueOf(name);
}

class UpdateUserSecurityPreferencesDtoProfileVisibilityEnum extends EnumClass {
  /// Profile visibility
  @BuiltValueEnumConst(wireName: r'private')
  static const UpdateUserSecurityPreferencesDtoProfileVisibilityEnum private =
      _$updateUserSecurityPreferencesDtoProfileVisibilityEnum_private;

  /// Profile visibility
  @BuiltValueEnumConst(wireName: r'school')
  static const UpdateUserSecurityPreferencesDtoProfileVisibilityEnum school =
      _$updateUserSecurityPreferencesDtoProfileVisibilityEnum_school;

  /// Profile visibility
  @BuiltValueEnumConst(wireName: r'public')
  static const UpdateUserSecurityPreferencesDtoProfileVisibilityEnum public =
      _$updateUserSecurityPreferencesDtoProfileVisibilityEnum_public;

  static Serializer<UpdateUserSecurityPreferencesDtoProfileVisibilityEnum>
  get serializer =>
      _$updateUserSecurityPreferencesDtoProfileVisibilityEnumSerializer;

  const UpdateUserSecurityPreferencesDtoProfileVisibilityEnum._(String name)
    : super(name);

  static BuiltSet<UpdateUserSecurityPreferencesDtoProfileVisibilityEnum>
  get values => _$updateUserSecurityPreferencesDtoProfileVisibilityEnumValues;
  static UpdateUserSecurityPreferencesDtoProfileVisibilityEnum valueOf(
    String name,
  ) => _$updateUserSecurityPreferencesDtoProfileVisibilityEnumValueOf(name);
}
