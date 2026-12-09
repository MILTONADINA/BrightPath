//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'consent_preferences_dto.g.dart';

/// ConsentPreferencesDto
///
/// Properties:
/// * [marketing] - Consent for marketing communications
/// * [analytics] - Consent for analytics and usage tracking
/// * [thirdParty] - Consent for sharing data with third-party services
/// * [pushNotifications] - Consent for receiving push notifications
/// * [sms] - Consent for receiving SMS messages
/// * [email] - Consent for receiving email communications
/// * [termsAcceptedAt] - ISO-8601 timestamp the Terms & Conditions were accepted
/// * [privacyAcceptedAt] - ISO-8601 timestamp the Privacy Policy was accepted
/// * [dataProcessingAcceptedAt] - ISO-8601 timestamp data-processing consent was given
/// * [communicationsOptIn] - Explicit opt-in for product/marketing communications
@BuiltValue()
abstract class ConsentPreferencesDto
    implements Built<ConsentPreferencesDto, ConsentPreferencesDtoBuilder> {
  /// Consent for marketing communications
  @BuiltValueField(wireName: r'marketing')
  bool? get marketing;

  /// Consent for analytics and usage tracking
  @BuiltValueField(wireName: r'analytics')
  bool? get analytics;

  /// Consent for sharing data with third-party services
  @BuiltValueField(wireName: r'third_party')
  bool? get thirdParty;

  /// Consent for receiving push notifications
  @BuiltValueField(wireName: r'push_notifications')
  bool? get pushNotifications;

  /// Consent for receiving SMS messages
  @BuiltValueField(wireName: r'sms')
  bool? get sms;

  /// Consent for receiving email communications
  @BuiltValueField(wireName: r'email')
  bool? get email;

  /// ISO-8601 timestamp the Terms & Conditions were accepted
  @BuiltValueField(wireName: r'terms_accepted_at')
  String? get termsAcceptedAt;

  /// ISO-8601 timestamp the Privacy Policy was accepted
  @BuiltValueField(wireName: r'privacy_accepted_at')
  String? get privacyAcceptedAt;

  /// ISO-8601 timestamp data-processing consent was given
  @BuiltValueField(wireName: r'data_processing_accepted_at')
  String? get dataProcessingAcceptedAt;

  /// Explicit opt-in for product/marketing communications
  @BuiltValueField(wireName: r'communications_opt_in')
  bool? get communicationsOptIn;

  ConsentPreferencesDto._();

  factory ConsentPreferencesDto([
    void updates(ConsentPreferencesDtoBuilder b),
  ]) = _$ConsentPreferencesDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ConsentPreferencesDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConsentPreferencesDto> get serializer =>
      _$ConsentPreferencesDtoSerializer();
}

class _$ConsentPreferencesDtoSerializer
    implements PrimitiveSerializer<ConsentPreferencesDto> {
  @override
  final Iterable<Type> types = const [
    ConsentPreferencesDto,
    _$ConsentPreferencesDto,
  ];

  @override
  final String wireName = r'ConsentPreferencesDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConsentPreferencesDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.marketing != null) {
      yield r'marketing';
      yield serializers.serialize(
        object.marketing,
        specifiedType: const FullType(bool),
      );
    }
    if (object.analytics != null) {
      yield r'analytics';
      yield serializers.serialize(
        object.analytics,
        specifiedType: const FullType(bool),
      );
    }
    if (object.thirdParty != null) {
      yield r'third_party';
      yield serializers.serialize(
        object.thirdParty,
        specifiedType: const FullType(bool),
      );
    }
    if (object.pushNotifications != null) {
      yield r'push_notifications';
      yield serializers.serialize(
        object.pushNotifications,
        specifiedType: const FullType(bool),
      );
    }
    if (object.sms != null) {
      yield r'sms';
      yield serializers.serialize(
        object.sms,
        specifiedType: const FullType(bool),
      );
    }
    if (object.email != null) {
      yield r'email';
      yield serializers.serialize(
        object.email,
        specifiedType: const FullType(bool),
      );
    }
    if (object.termsAcceptedAt != null) {
      yield r'terms_accepted_at';
      yield serializers.serialize(
        object.termsAcceptedAt,
        specifiedType: const FullType(String),
      );
    }
    if (object.privacyAcceptedAt != null) {
      yield r'privacy_accepted_at';
      yield serializers.serialize(
        object.privacyAcceptedAt,
        specifiedType: const FullType(String),
      );
    }
    if (object.dataProcessingAcceptedAt != null) {
      yield r'data_processing_accepted_at';
      yield serializers.serialize(
        object.dataProcessingAcceptedAt,
        specifiedType: const FullType(String),
      );
    }
    if (object.communicationsOptIn != null) {
      yield r'communications_opt_in';
      yield serializers.serialize(
        object.communicationsOptIn,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    ConsentPreferencesDto object, {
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
    required ConsentPreferencesDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'marketing':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.marketing = valueDes;
          break;
        case r'analytics':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.analytics = valueDes;
          break;
        case r'third_party':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.thirdParty = valueDes;
          break;
        case r'push_notifications':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.pushNotifications = valueDes;
          break;
        case r'sms':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.sms = valueDes;
          break;
        case r'email':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.email = valueDes;
          break;
        case r'terms_accepted_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.termsAcceptedAt = valueDes;
          break;
        case r'privacy_accepted_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.privacyAcceptedAt = valueDes;
          break;
        case r'data_processing_accepted_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.dataProcessingAcceptedAt = valueDes;
          break;
        case r'communications_opt_in':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.communicationsOptIn = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ConsentPreferencesDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ConsentPreferencesDtoBuilder();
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
