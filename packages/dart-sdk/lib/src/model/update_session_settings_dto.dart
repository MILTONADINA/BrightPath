//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_session_settings_dto.g.dart';

/// UpdateSessionSettingsDto
///
/// Properties:
/// * [sessionTimeoutMinutes] - Session timeout in minutes
/// * [maxConcurrentSessions] - Maximum concurrent sessions allowed
/// * [require2fa] - Whether to require 2FA
/// * [idleTimeoutMinutes] - Idle timeout in minutes (5-120)
/// * [absoluteTimeoutHours] - Absolute session timeout in hours (1-168)
/// * [rememberMeDays] - Remember-me duration in days (1-90)
/// * [require2faAfterDays] - Days before requiring 2FA re-verification (1-365)
@BuiltValue()
abstract class UpdateSessionSettingsDto
    implements
        Built<UpdateSessionSettingsDto, UpdateSessionSettingsDtoBuilder> {
  /// Session timeout in minutes
  @BuiltValueField(wireName: r'session_timeout_minutes')
  num? get sessionTimeoutMinutes;

  /// Maximum concurrent sessions allowed
  @BuiltValueField(wireName: r'max_concurrent_sessions')
  num? get maxConcurrentSessions;

  /// Whether to require 2FA
  @BuiltValueField(wireName: r'require_2fa')
  bool? get require2fa;

  /// Idle timeout in minutes (5-120)
  @BuiltValueField(wireName: r'idle_timeout_minutes')
  num? get idleTimeoutMinutes;

  /// Absolute session timeout in hours (1-168)
  @BuiltValueField(wireName: r'absolute_timeout_hours')
  num? get absoluteTimeoutHours;

  /// Remember-me duration in days (1-90)
  @BuiltValueField(wireName: r'remember_me_days')
  num? get rememberMeDays;

  /// Days before requiring 2FA re-verification (1-365)
  @BuiltValueField(wireName: r'require_2fa_after_days')
  num? get require2faAfterDays;

  UpdateSessionSettingsDto._();

  factory UpdateSessionSettingsDto([
    void updates(UpdateSessionSettingsDtoBuilder b),
  ]) = _$UpdateSessionSettingsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateSessionSettingsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateSessionSettingsDto> get serializer =>
      _$UpdateSessionSettingsDtoSerializer();
}

class _$UpdateSessionSettingsDtoSerializer
    implements PrimitiveSerializer<UpdateSessionSettingsDto> {
  @override
  final Iterable<Type> types = const [
    UpdateSessionSettingsDto,
    _$UpdateSessionSettingsDto,
  ];

  @override
  final String wireName = r'UpdateSessionSettingsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateSessionSettingsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.sessionTimeoutMinutes != null) {
      yield r'session_timeout_minutes';
      yield serializers.serialize(
        object.sessionTimeoutMinutes,
        specifiedType: const FullType(num),
      );
    }
    if (object.maxConcurrentSessions != null) {
      yield r'max_concurrent_sessions';
      yield serializers.serialize(
        object.maxConcurrentSessions,
        specifiedType: const FullType(num),
      );
    }
    if (object.require2fa != null) {
      yield r'require_2fa';
      yield serializers.serialize(
        object.require2fa,
        specifiedType: const FullType(bool),
      );
    }
    if (object.idleTimeoutMinutes != null) {
      yield r'idle_timeout_minutes';
      yield serializers.serialize(
        object.idleTimeoutMinutes,
        specifiedType: const FullType(num),
      );
    }
    if (object.absoluteTimeoutHours != null) {
      yield r'absolute_timeout_hours';
      yield serializers.serialize(
        object.absoluteTimeoutHours,
        specifiedType: const FullType(num),
      );
    }
    if (object.rememberMeDays != null) {
      yield r'remember_me_days';
      yield serializers.serialize(
        object.rememberMeDays,
        specifiedType: const FullType(num),
      );
    }
    if (object.require2faAfterDays != null) {
      yield r'require_2fa_after_days';
      yield serializers.serialize(
        object.require2faAfterDays,
        specifiedType: const FullType(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateSessionSettingsDto object, {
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
    required UpdateSessionSettingsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'session_timeout_minutes':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.sessionTimeoutMinutes = valueDes;
          break;
        case r'max_concurrent_sessions':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.maxConcurrentSessions = valueDes;
          break;
        case r'require_2fa':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.require2fa = valueDes;
          break;
        case r'idle_timeout_minutes':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.idleTimeoutMinutes = valueDes;
          break;
        case r'absolute_timeout_hours':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.absoluteTimeoutHours = valueDes;
          break;
        case r'remember_me_days':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.rememberMeDays = valueDes;
          break;
        case r'require_2fa_after_days':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.require2faAfterDays = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateSessionSettingsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateSessionSettingsDtoBuilder();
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
