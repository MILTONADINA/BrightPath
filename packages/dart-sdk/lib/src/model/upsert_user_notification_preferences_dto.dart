//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'upsert_user_notification_preferences_dto.g.dart';

/// UpsertUserNotificationPreferencesDto
///
/// Properties:
/// * [emailEnabled] - Enable email notifications
/// * [emailNotifications] - Enable email notifications (alias)
/// * [smsEnabled] - Enable SMS notifications
/// * [smsNotifications] - Enable SMS notifications (alias)
/// * [whatsappEnabled] - Enable WhatsApp notifications
/// * [whatsappNotifications] - Enable WhatsApp notifications (alias)
/// * [marketingEmails] - Receive marketing emails
/// * [marketingEnabled] - Receive marketing communications
/// * [photoConsent] - Consent to photo usage
/// * [dataSharingConsent] - Consent to data sharing
@BuiltValue()
abstract class UpsertUserNotificationPreferencesDto
    implements
        Built<
          UpsertUserNotificationPreferencesDto,
          UpsertUserNotificationPreferencesDtoBuilder
        > {
  /// Enable email notifications
  @BuiltValueField(wireName: r'email_enabled')
  bool? get emailEnabled;

  /// Enable email notifications (alias)
  @BuiltValueField(wireName: r'email_notifications')
  bool? get emailNotifications;

  /// Enable SMS notifications
  @BuiltValueField(wireName: r'sms_enabled')
  bool? get smsEnabled;

  /// Enable SMS notifications (alias)
  @BuiltValueField(wireName: r'sms_notifications')
  bool? get smsNotifications;

  /// Enable WhatsApp notifications
  @BuiltValueField(wireName: r'whatsapp_enabled')
  bool? get whatsappEnabled;

  /// Enable WhatsApp notifications (alias)
  @BuiltValueField(wireName: r'whatsapp_notifications')
  bool? get whatsappNotifications;

  /// Receive marketing emails
  @BuiltValueField(wireName: r'marketing_emails')
  bool? get marketingEmails;

  /// Receive marketing communications
  @BuiltValueField(wireName: r'marketing_enabled')
  bool? get marketingEnabled;

  /// Consent to photo usage
  @BuiltValueField(wireName: r'photo_consent')
  bool? get photoConsent;

  /// Consent to data sharing
  @BuiltValueField(wireName: r'data_sharing_consent')
  bool? get dataSharingConsent;

  UpsertUserNotificationPreferencesDto._();

  factory UpsertUserNotificationPreferencesDto([
    void updates(UpsertUserNotificationPreferencesDtoBuilder b),
  ]) = _$UpsertUserNotificationPreferencesDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpsertUserNotificationPreferencesDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpsertUserNotificationPreferencesDto> get serializer =>
      _$UpsertUserNotificationPreferencesDtoSerializer();
}

class _$UpsertUserNotificationPreferencesDtoSerializer
    implements PrimitiveSerializer<UpsertUserNotificationPreferencesDto> {
  @override
  final Iterable<Type> types = const [
    UpsertUserNotificationPreferencesDto,
    _$UpsertUserNotificationPreferencesDto,
  ];

  @override
  final String wireName = r'UpsertUserNotificationPreferencesDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpsertUserNotificationPreferencesDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.emailEnabled != null) {
      yield r'email_enabled';
      yield serializers.serialize(
        object.emailEnabled,
        specifiedType: const FullType(bool),
      );
    }
    if (object.emailNotifications != null) {
      yield r'email_notifications';
      yield serializers.serialize(
        object.emailNotifications,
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
    if (object.smsNotifications != null) {
      yield r'sms_notifications';
      yield serializers.serialize(
        object.smsNotifications,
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
    if (object.whatsappNotifications != null) {
      yield r'whatsapp_notifications';
      yield serializers.serialize(
        object.whatsappNotifications,
        specifiedType: const FullType(bool),
      );
    }
    if (object.marketingEmails != null) {
      yield r'marketing_emails';
      yield serializers.serialize(
        object.marketingEmails,
        specifiedType: const FullType(bool),
      );
    }
    if (object.marketingEnabled != null) {
      yield r'marketing_enabled';
      yield serializers.serialize(
        object.marketingEnabled,
        specifiedType: const FullType(bool),
      );
    }
    if (object.photoConsent != null) {
      yield r'photo_consent';
      yield serializers.serialize(
        object.photoConsent,
        specifiedType: const FullType(bool),
      );
    }
    if (object.dataSharingConsent != null) {
      yield r'data_sharing_consent';
      yield serializers.serialize(
        object.dataSharingConsent,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpsertUserNotificationPreferencesDto object, {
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
    required UpsertUserNotificationPreferencesDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'email_enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.emailEnabled = valueDes;
          break;
        case r'email_notifications':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.emailNotifications = valueDes;
          break;
        case r'sms_enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.smsEnabled = valueDes;
          break;
        case r'sms_notifications':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.smsNotifications = valueDes;
          break;
        case r'whatsapp_enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.whatsappEnabled = valueDes;
          break;
        case r'whatsapp_notifications':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.whatsappNotifications = valueDes;
          break;
        case r'marketing_emails':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.marketingEmails = valueDes;
          break;
        case r'marketing_enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.marketingEnabled = valueDes;
          break;
        case r'photo_consent':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.photoConsent = valueDes;
          break;
        case r'data_sharing_consent':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.dataSharingConsent = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpsertUserNotificationPreferencesDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpsertUserNotificationPreferencesDtoBuilder();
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
