//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_notification_preferences_dto.g.dart';

/// UpdateNotificationPreferencesDto
///
/// Properties:
/// * [emailEnabled] - Enable email notifications
/// * [smsEnabled] - Enable SMS notifications
/// * [pushEnabled] - Enable push notifications (FCM/APNs)
/// * [whatsappEnabled] - Enable WhatsApp notifications
/// * [gradeNotifications] - Receive grade release notifications
/// * [attendanceNotifications] - Receive attendance notifications
/// * [feeNotifications] - Receive fee/payment notifications
/// * [announcementNotifications] - Receive announcement notifications
/// * [quietHoursEnabled] - Enable quiet hours (no notifications during set times)
@BuiltValue()
abstract class UpdateNotificationPreferencesDto implements Built<UpdateNotificationPreferencesDto, UpdateNotificationPreferencesDtoBuilder> {
  /// Enable email notifications
  @BuiltValueField(wireName: r'email_enabled')
  bool? get emailEnabled;

  /// Enable SMS notifications
  @BuiltValueField(wireName: r'sms_enabled')
  bool? get smsEnabled;

  /// Enable push notifications (FCM/APNs)
  @BuiltValueField(wireName: r'push_enabled')
  bool? get pushEnabled;

  /// Enable WhatsApp notifications
  @BuiltValueField(wireName: r'whatsapp_enabled')
  bool? get whatsappEnabled;

  /// Receive grade release notifications
  @BuiltValueField(wireName: r'grade_notifications')
  bool? get gradeNotifications;

  /// Receive attendance notifications
  @BuiltValueField(wireName: r'attendance_notifications')
  bool? get attendanceNotifications;

  /// Receive fee/payment notifications
  @BuiltValueField(wireName: r'fee_notifications')
  bool? get feeNotifications;

  /// Receive announcement notifications
  @BuiltValueField(wireName: r'announcement_notifications')
  bool? get announcementNotifications;

  /// Enable quiet hours (no notifications during set times)
  @BuiltValueField(wireName: r'quiet_hours_enabled')
  bool? get quietHoursEnabled;

  UpdateNotificationPreferencesDto._();

  factory UpdateNotificationPreferencesDto([void updates(UpdateNotificationPreferencesDtoBuilder b)]) = _$UpdateNotificationPreferencesDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateNotificationPreferencesDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateNotificationPreferencesDto> get serializer => _$UpdateNotificationPreferencesDtoSerializer();
}

class _$UpdateNotificationPreferencesDtoSerializer implements PrimitiveSerializer<UpdateNotificationPreferencesDto> {
  @override
  final Iterable<Type> types = const [UpdateNotificationPreferencesDto, _$UpdateNotificationPreferencesDto];

  @override
  final String wireName = r'UpdateNotificationPreferencesDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateNotificationPreferencesDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.emailEnabled != null) {
      yield r'email_enabled';
      yield serializers.serialize(
        object.emailEnabled,
        specifiedType: const FullType(bool),
      );
    }
    if (object.smsEnabled != null) {
      yield r'sms_enabled';
      yield serializers.serialize(
        object.smsEnabled,
        specifiedType: const FullType(bool),
      );
    }
    if (object.pushEnabled != null) {
      yield r'push_enabled';
      yield serializers.serialize(
        object.pushEnabled,
        specifiedType: const FullType(bool),
      );
    }
    if (object.whatsappEnabled != null) {
      yield r'whatsapp_enabled';
      yield serializers.serialize(
        object.whatsappEnabled,
        specifiedType: const FullType(bool),
      );
    }
    if (object.gradeNotifications != null) {
      yield r'grade_notifications';
      yield serializers.serialize(
        object.gradeNotifications,
        specifiedType: const FullType(bool),
      );
    }
    if (object.attendanceNotifications != null) {
      yield r'attendance_notifications';
      yield serializers.serialize(
        object.attendanceNotifications,
        specifiedType: const FullType(bool),
      );
    }
    if (object.feeNotifications != null) {
      yield r'fee_notifications';
      yield serializers.serialize(
        object.feeNotifications,
        specifiedType: const FullType(bool),
      );
    }
    if (object.announcementNotifications != null) {
      yield r'announcement_notifications';
      yield serializers.serialize(
        object.announcementNotifications,
        specifiedType: const FullType(bool),
      );
    }
    if (object.quietHoursEnabled != null) {
      yield r'quiet_hours_enabled';
      yield serializers.serialize(
        object.quietHoursEnabled,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateNotificationPreferencesDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object, specifiedType: specifiedType).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required UpdateNotificationPreferencesDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'email_enabled':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.emailEnabled = valueDes;
          break;
        case r'sms_enabled':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.smsEnabled = valueDes;
          break;
        case r'push_enabled':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.pushEnabled = valueDes;
          break;
        case r'whatsapp_enabled':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.whatsappEnabled = valueDes;
          break;
        case r'grade_notifications':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.gradeNotifications = valueDes;
          break;
        case r'attendance_notifications':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.attendanceNotifications = valueDes;
          break;
        case r'fee_notifications':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.feeNotifications = valueDes;
          break;
        case r'announcement_notifications':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.announcementNotifications = valueDes;
          break;
        case r'quiet_hours_enabled':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.quietHoursEnabled = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateNotificationPreferencesDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateNotificationPreferencesDtoBuilder();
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

