//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_guardian_dto.g.dart';

/// CreateGuardianDto
///
/// Properties:
/// * [tenantId] - Tenant UUID. Server-derived from the authenticated JWT — the controller always overwrites this from req.user.tenant_id, so the client may (and should) omit it.
/// * [title] - Guardian title
/// * [firstName] - Guardian first name
/// * [lastName] - Guardian last name
/// * [phonePrimary] - Primary phone number
/// * [phoneSecondary] - Secondary phone number
/// * [email] - Email address
/// * [address] - Physical address
/// * [city] - City of residence
/// * [postalCode] - Postal code
/// * [occupation] - Occupation
/// * [employer] - Employer name
/// * [workPhone] - Work phone number
/// * [nationalId] - National ID number
/// * [photoUrl] - Profile photo URL
/// * [preferredLanguage] - Preferred language code
/// * [preferredContactMethod] - Preferred contact method
/// * [smsOptIn] - Opt-in for SMS notifications
/// * [emailOptIn] - Opt-in for email notifications
@BuiltValue()
abstract class CreateGuardianDto
    implements Built<CreateGuardianDto, CreateGuardianDtoBuilder> {
  /// Tenant UUID. Server-derived from the authenticated JWT — the controller always overwrites this from req.user.tenant_id, so the client may (and should) omit it.
  @BuiltValueField(wireName: r'tenant_id')
  String? get tenantId;

  /// Guardian title
  @BuiltValueField(wireName: r'title')
  CreateGuardianDtoTitleEnum? get title;
  // enum titleEnum {  Mr,  Mrs,  Ms,  Dr,  Prof,  Rev,  };

  /// Guardian first name
  @BuiltValueField(wireName: r'first_name')
  String get firstName;

  /// Guardian last name
  @BuiltValueField(wireName: r'last_name')
  String get lastName;

  /// Primary phone number
  @BuiltValueField(wireName: r'phone_primary')
  String get phonePrimary;

  /// Secondary phone number
  @BuiltValueField(wireName: r'phone_secondary')
  String? get phoneSecondary;

  /// Email address
  @BuiltValueField(wireName: r'email')
  String? get email;

  /// Physical address
  @BuiltValueField(wireName: r'address')
  String? get address;

  /// City of residence
  @BuiltValueField(wireName: r'city')
  String? get city;

  /// Postal code
  @BuiltValueField(wireName: r'postal_code')
  String? get postalCode;

  /// Occupation
  @BuiltValueField(wireName: r'occupation')
  String? get occupation;

  /// Employer name
  @BuiltValueField(wireName: r'employer')
  String? get employer;

  /// Work phone number
  @BuiltValueField(wireName: r'work_phone')
  String? get workPhone;

  /// National ID number
  @BuiltValueField(wireName: r'national_id')
  String? get nationalId;

  /// Profile photo URL
  @BuiltValueField(wireName: r'photo_url')
  String? get photoUrl;

  /// Preferred language code
  @BuiltValueField(wireName: r'preferred_language')
  String? get preferredLanguage;

  /// Preferred contact method
  @BuiltValueField(wireName: r'preferred_contact_method')
  CreateGuardianDtoPreferredContactMethodEnum? get preferredContactMethod;
  // enum preferredContactMethodEnum {  sms,  email,  phone_call,  whatsapp,  in_app,  };

  /// Opt-in for SMS notifications
  @BuiltValueField(wireName: r'sms_opt_in')
  bool? get smsOptIn;

  /// Opt-in for email notifications
  @BuiltValueField(wireName: r'email_opt_in')
  bool? get emailOptIn;

  CreateGuardianDto._();

  factory CreateGuardianDto([void updates(CreateGuardianDtoBuilder b)]) =
      _$CreateGuardianDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateGuardianDtoBuilder b) => b
    ..preferredLanguage = 'en'
    ..preferredContactMethod =
        CreateGuardianDtoPreferredContactMethodEnum.valueOf('sms')
    ..smsOptIn = true
    ..emailOptIn = true;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateGuardianDto> get serializer =>
      _$CreateGuardianDtoSerializer();
}

class _$CreateGuardianDtoSerializer
    implements PrimitiveSerializer<CreateGuardianDto> {
  @override
  final Iterable<Type> types = const [CreateGuardianDto, _$CreateGuardianDto];

  @override
  final String wireName = r'CreateGuardianDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateGuardianDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.tenantId != null) {
      yield r'tenant_id';
      yield serializers.serialize(
        object.tenantId,
        specifiedType: const FullType(String),
      );
    }
    if (object.title != null) {
      yield r'title';
      yield serializers.serialize(
        object.title,
        specifiedType: const FullType(CreateGuardianDtoTitleEnum),
      );
    }
    yield r'first_name';
    yield serializers.serialize(
      object.firstName,
      specifiedType: const FullType(String),
    );
    yield r'last_name';
    yield serializers.serialize(
      object.lastName,
      specifiedType: const FullType(String),
    );
    yield r'phone_primary';
    yield serializers.serialize(
      object.phonePrimary,
      specifiedType: const FullType(String),
    );
    if (object.phoneSecondary != null) {
      yield r'phone_secondary';
      yield serializers.serialize(
        object.phoneSecondary,
        specifiedType: const FullType(String),
      );
    }
    if (object.email != null) {
      yield r'email';
      yield serializers.serialize(
        object.email,
        specifiedType: const FullType(String),
      );
    }
    if (object.address != null) {
      yield r'address';
      yield serializers.serialize(
        object.address,
        specifiedType: const FullType(String),
      );
    }
    if (object.city != null) {
      yield r'city';
      yield serializers.serialize(
        object.city,
        specifiedType: const FullType(String),
      );
    }
    if (object.postalCode != null) {
      yield r'postal_code';
      yield serializers.serialize(
        object.postalCode,
        specifiedType: const FullType(String),
      );
    }
    if (object.occupation != null) {
      yield r'occupation';
      yield serializers.serialize(
        object.occupation,
        specifiedType: const FullType(String),
      );
    }
    if (object.employer != null) {
      yield r'employer';
      yield serializers.serialize(
        object.employer,
        specifiedType: const FullType(String),
      );
    }
    if (object.workPhone != null) {
      yield r'work_phone';
      yield serializers.serialize(
        object.workPhone,
        specifiedType: const FullType(String),
      );
    }
    if (object.nationalId != null) {
      yield r'national_id';
      yield serializers.serialize(
        object.nationalId,
        specifiedType: const FullType(String),
      );
    }
    if (object.photoUrl != null) {
      yield r'photo_url';
      yield serializers.serialize(
        object.photoUrl,
        specifiedType: const FullType(String),
      );
    }
    if (object.preferredLanguage != null) {
      yield r'preferred_language';
      yield serializers.serialize(
        object.preferredLanguage,
        specifiedType: const FullType(String),
      );
    }
    if (object.preferredContactMethod != null) {
      yield r'preferred_contact_method';
      yield serializers.serialize(
        object.preferredContactMethod,
        specifiedType: const FullType(
          CreateGuardianDtoPreferredContactMethodEnum,
        ),
      );
    }
    if (object.smsOptIn != null) {
      yield r'sms_opt_in';
      yield serializers.serialize(
        object.smsOptIn,
        specifiedType: const FullType(bool),
      );
    }
    if (object.emailOptIn != null) {
      yield r'email_opt_in';
      yield serializers.serialize(
        object.emailOptIn,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateGuardianDto object, {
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
    required CreateGuardianDtoBuilder result,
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
        case r'title':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(CreateGuardianDtoTitleEnum),
                  )
                  as CreateGuardianDtoTitleEnum;
          result.title = valueDes;
          break;
        case r'first_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.firstName = valueDes;
          break;
        case r'last_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.lastName = valueDes;
          break;
        case r'phone_primary':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.phonePrimary = valueDes;
          break;
        case r'phone_secondary':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.phoneSecondary = valueDes;
          break;
        case r'email':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.email = valueDes;
          break;
        case r'address':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.address = valueDes;
          break;
        case r'city':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.city = valueDes;
          break;
        case r'postal_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.postalCode = valueDes;
          break;
        case r'occupation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.occupation = valueDes;
          break;
        case r'employer':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.employer = valueDes;
          break;
        case r'work_phone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.workPhone = valueDes;
          break;
        case r'national_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.nationalId = valueDes;
          break;
        case r'photo_url':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.photoUrl = valueDes;
          break;
        case r'preferred_language':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.preferredLanguage = valueDes;
          break;
        case r'preferred_contact_method':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateGuardianDtoPreferredContactMethodEnum,
                    ),
                  )
                  as CreateGuardianDtoPreferredContactMethodEnum;
          result.preferredContactMethod = valueDes;
          break;
        case r'sms_opt_in':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.smsOptIn = valueDes;
          break;
        case r'email_opt_in':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.emailOptIn = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateGuardianDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateGuardianDtoBuilder();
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

class CreateGuardianDtoTitleEnum extends EnumClass {
  /// Guardian title
  @BuiltValueEnumConst(wireName: r'Mr')
  static const CreateGuardianDtoTitleEnum mr = _$createGuardianDtoTitleEnum_mr;

  /// Guardian title
  @BuiltValueEnumConst(wireName: r'Mrs')
  static const CreateGuardianDtoTitleEnum mrs =
      _$createGuardianDtoTitleEnum_mrs;

  /// Guardian title
  @BuiltValueEnumConst(wireName: r'Ms')
  static const CreateGuardianDtoTitleEnum ms = _$createGuardianDtoTitleEnum_ms;

  /// Guardian title
  @BuiltValueEnumConst(wireName: r'Dr')
  static const CreateGuardianDtoTitleEnum dr = _$createGuardianDtoTitleEnum_dr;

  /// Guardian title
  @BuiltValueEnumConst(wireName: r'Prof')
  static const CreateGuardianDtoTitleEnum prof =
      _$createGuardianDtoTitleEnum_prof;

  /// Guardian title
  @BuiltValueEnumConst(wireName: r'Rev')
  static const CreateGuardianDtoTitleEnum rev =
      _$createGuardianDtoTitleEnum_rev;

  static Serializer<CreateGuardianDtoTitleEnum> get serializer =>
      _$createGuardianDtoTitleEnumSerializer;

  const CreateGuardianDtoTitleEnum._(String name) : super(name);

  static BuiltSet<CreateGuardianDtoTitleEnum> get values =>
      _$createGuardianDtoTitleEnumValues;
  static CreateGuardianDtoTitleEnum valueOf(String name) =>
      _$createGuardianDtoTitleEnumValueOf(name);
}

class CreateGuardianDtoPreferredContactMethodEnum extends EnumClass {
  /// Preferred contact method
  @BuiltValueEnumConst(wireName: r'sms')
  static const CreateGuardianDtoPreferredContactMethodEnum sms =
      _$createGuardianDtoPreferredContactMethodEnum_sms;

  /// Preferred contact method
  @BuiltValueEnumConst(wireName: r'email')
  static const CreateGuardianDtoPreferredContactMethodEnum email =
      _$createGuardianDtoPreferredContactMethodEnum_email;

  /// Preferred contact method
  @BuiltValueEnumConst(wireName: r'phone_call')
  static const CreateGuardianDtoPreferredContactMethodEnum phoneCall =
      _$createGuardianDtoPreferredContactMethodEnum_phoneCall;

  /// Preferred contact method
  @BuiltValueEnumConst(wireName: r'whatsapp')
  static const CreateGuardianDtoPreferredContactMethodEnum whatsapp =
      _$createGuardianDtoPreferredContactMethodEnum_whatsapp;

  /// Preferred contact method
  @BuiltValueEnumConst(wireName: r'in_app')
  static const CreateGuardianDtoPreferredContactMethodEnum inApp =
      _$createGuardianDtoPreferredContactMethodEnum_inApp;

  static Serializer<CreateGuardianDtoPreferredContactMethodEnum>
  get serializer => _$createGuardianDtoPreferredContactMethodEnumSerializer;

  const CreateGuardianDtoPreferredContactMethodEnum._(String name)
    : super(name);

  static BuiltSet<CreateGuardianDtoPreferredContactMethodEnum> get values =>
      _$createGuardianDtoPreferredContactMethodEnumValues;
  static CreateGuardianDtoPreferredContactMethodEnum valueOf(String name) =>
      _$createGuardianDtoPreferredContactMethodEnumValueOf(name);
}
