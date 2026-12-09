//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'auth_ceremonies_submit_application_dto.g.dart';

/// AuthCeremoniesSubmitApplicationDto
///
/// Properties:
/// * [organizationId] - Leaf school (ADR-006) applied to
/// * [intendedPeriod]
/// * [applicantGivenName]
/// * [applicantFamilyName]
/// * [applicantDateOfBirth]
/// * [contactEmail]
/// * [locale]
/// * [intentId]
@BuiltValue()
abstract class AuthCeremoniesSubmitApplicationDto
    implements
        Built<
          AuthCeremoniesSubmitApplicationDto,
          AuthCeremoniesSubmitApplicationDtoBuilder
        > {
  /// Leaf school (ADR-006) applied to
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'intended_period')
  String get intendedPeriod;

  @BuiltValueField(wireName: r'applicant_given_name')
  String get applicantGivenName;

  @BuiltValueField(wireName: r'applicant_family_name')
  String get applicantFamilyName;

  @BuiltValueField(wireName: r'applicant_date_of_birth')
  Date get applicantDateOfBirth;

  @BuiltValueField(wireName: r'contact_email')
  String get contactEmail;

  @BuiltValueField(wireName: r'locale')
  String? get locale;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  AuthCeremoniesSubmitApplicationDto._();

  factory AuthCeremoniesSubmitApplicationDto([
    void updates(AuthCeremoniesSubmitApplicationDtoBuilder b),
  ]) = _$AuthCeremoniesSubmitApplicationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AuthCeremoniesSubmitApplicationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AuthCeremoniesSubmitApplicationDto> get serializer =>
      _$AuthCeremoniesSubmitApplicationDtoSerializer();
}

class _$AuthCeremoniesSubmitApplicationDtoSerializer
    implements PrimitiveSerializer<AuthCeremoniesSubmitApplicationDto> {
  @override
  final Iterable<Type> types = const [
    AuthCeremoniesSubmitApplicationDto,
    _$AuthCeremoniesSubmitApplicationDto,
  ];

  @override
  final String wireName = r'AuthCeremoniesSubmitApplicationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AuthCeremoniesSubmitApplicationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'intended_period';
    yield serializers.serialize(
      object.intendedPeriod,
      specifiedType: const FullType(String),
    );
    yield r'applicant_given_name';
    yield serializers.serialize(
      object.applicantGivenName,
      specifiedType: const FullType(String),
    );
    yield r'applicant_family_name';
    yield serializers.serialize(
      object.applicantFamilyName,
      specifiedType: const FullType(String),
    );
    yield r'applicant_date_of_birth';
    yield serializers.serialize(
      object.applicantDateOfBirth,
      specifiedType: const FullType(Date),
    );
    yield r'contact_email';
    yield serializers.serialize(
      object.contactEmail,
      specifiedType: const FullType(String),
    );
    if (object.locale != null) {
      yield r'locale';
      yield serializers.serialize(
        object.locale,
        specifiedType: const FullType(String),
      );
    }
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AuthCeremoniesSubmitApplicationDto object, {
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
    required AuthCeremoniesSubmitApplicationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'intended_period':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intendedPeriod = valueDes;
          break;
        case r'applicant_given_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.applicantGivenName = valueDes;
          break;
        case r'applicant_family_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.applicantFamilyName = valueDes;
          break;
        case r'applicant_date_of_birth':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.applicantDateOfBirth = valueDes;
          break;
        case r'contact_email':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.contactEmail = valueDes;
          break;
        case r'locale':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.locale = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AuthCeremoniesSubmitApplicationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AuthCeremoniesSubmitApplicationDtoBuilder();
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
