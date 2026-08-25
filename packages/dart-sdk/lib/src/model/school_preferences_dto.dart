//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'school_preferences_dto.g.dart';

/// SchoolPreferencesDto
///
/// Properties:
/// * [academicYear]
/// * [termsPerYear]
/// * [allowOnlinePayments]
/// * [allowParentPortal]
/// * [allowStudentSelfRegistration]
/// * [requireEmailVerification]
/// * [enableSms]
/// * [enableEmail]
/// * [enableWhatsapp]
/// * [defaultLanguage]
@BuiltValue()
abstract class SchoolPreferencesDto
    implements Built<SchoolPreferencesDto, SchoolPreferencesDtoBuilder> {
  @BuiltValueField(wireName: r'academic_year')
  String? get academicYear;

  @BuiltValueField(wireName: r'terms_per_year')
  num? get termsPerYear;

  @BuiltValueField(wireName: r'allow_online_payments')
  bool? get allowOnlinePayments;

  @BuiltValueField(wireName: r'allow_parent_portal')
  bool? get allowParentPortal;

  @BuiltValueField(wireName: r'allow_student_self_registration')
  bool? get allowStudentSelfRegistration;

  @BuiltValueField(wireName: r'require_email_verification')
  bool? get requireEmailVerification;

  @BuiltValueField(wireName: r'enable_sms')
  bool? get enableSms;

  @BuiltValueField(wireName: r'enable_email')
  bool? get enableEmail;

  @BuiltValueField(wireName: r'enable_whatsapp')
  bool? get enableWhatsapp;

  @BuiltValueField(wireName: r'default_language')
  String? get defaultLanguage;

  SchoolPreferencesDto._();

  factory SchoolPreferencesDto([void updates(SchoolPreferencesDtoBuilder b)]) =
      _$SchoolPreferencesDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SchoolPreferencesDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SchoolPreferencesDto> get serializer =>
      _$SchoolPreferencesDtoSerializer();
}

class _$SchoolPreferencesDtoSerializer
    implements PrimitiveSerializer<SchoolPreferencesDto> {
  @override
  final Iterable<Type> types = const [
    SchoolPreferencesDto,
    _$SchoolPreferencesDto,
  ];

  @override
  final String wireName = r'SchoolPreferencesDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SchoolPreferencesDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.academicYear != null) {
      yield r'academic_year';
      yield serializers.serialize(
        object.academicYear,
        specifiedType: const FullType(String),
      );
    }
    if (object.termsPerYear != null) {
      yield r'terms_per_year';
      yield serializers.serialize(
        object.termsPerYear,
        specifiedType: const FullType(num),
      );
    }
    if (object.allowOnlinePayments != null) {
      yield r'allow_online_payments';
      yield serializers.serialize(
        object.allowOnlinePayments,
        specifiedType: const FullType(bool),
      );
    }
    if (object.allowParentPortal != null) {
      yield r'allow_parent_portal';
      yield serializers.serialize(
        object.allowParentPortal,
        specifiedType: const FullType(bool),
      );
    }
    if (object.allowStudentSelfRegistration != null) {
      yield r'allow_student_self_registration';
      yield serializers.serialize(
        object.allowStudentSelfRegistration,
        specifiedType: const FullType(bool),
      );
    }
    if (object.requireEmailVerification != null) {
      yield r'require_email_verification';
      yield serializers.serialize(
        object.requireEmailVerification,
        specifiedType: const FullType(bool),
      );
    }
    if (object.enableSms != null) {
      yield r'enable_sms';
      yield serializers.serialize(
        object.enableSms,
        specifiedType: const FullType(bool),
      );
    }
    if (object.enableEmail != null) {
      yield r'enable_email';
      yield serializers.serialize(
        object.enableEmail,
        specifiedType: const FullType(bool),
      );
    }
    if (object.enableWhatsapp != null) {
      yield r'enable_whatsapp';
      yield serializers.serialize(
        object.enableWhatsapp,
        specifiedType: const FullType(bool),
      );
    }
    if (object.defaultLanguage != null) {
      yield r'default_language';
      yield serializers.serialize(
        object.defaultLanguage,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    SchoolPreferencesDto object, {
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
    required SchoolPreferencesDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'academic_year':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.academicYear = valueDes;
          break;
        case r'terms_per_year':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.termsPerYear = valueDes;
          break;
        case r'allow_online_payments':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.allowOnlinePayments = valueDes;
          break;
        case r'allow_parent_portal':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.allowParentPortal = valueDes;
          break;
        case r'allow_student_self_registration':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.allowStudentSelfRegistration = valueDes;
          break;
        case r'require_email_verification':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.requireEmailVerification = valueDes;
          break;
        case r'enable_sms':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.enableSms = valueDes;
          break;
        case r'enable_email':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.enableEmail = valueDes;
          break;
        case r'enable_whatsapp':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.enableWhatsapp = valueDes;
          break;
        case r'default_language':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.defaultLanguage = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SchoolPreferencesDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SchoolPreferencesDtoBuilder();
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
