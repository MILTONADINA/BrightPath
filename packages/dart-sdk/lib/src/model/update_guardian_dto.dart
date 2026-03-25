//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_guardian_dto.g.dart';

/// UpdateGuardianDto
///
/// Properties:
/// * [tenantId] - Tenant UUID
/// * [organizationId] - Organization UUID
/// * [userId] - Linked user UUID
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
abstract class UpdateGuardianDto implements Built<UpdateGuardianDto, UpdateGuardianDtoBuilder> {
  /// Tenant UUID
  @BuiltValueField(wireName: r'tenant_id')
  String? get tenantId;

  /// Organization UUID
  @BuiltValueField(wireName: r'organization_id')
  String? get organizationId;

  /// Linked user UUID
  @BuiltValueField(wireName: r'user_id')
  String? get userId;

  /// Guardian title
  @BuiltValueField(wireName: r'title')
  UpdateGuardianDtoTitleEnum? get title;
  // enum titleEnum {  Mr,  Mrs,  Ms,  Dr,  Prof,  Rev,  };

  /// Guardian first name
  @BuiltValueField(wireName: r'first_name')
  String? get firstName;

  /// Guardian last name
  @BuiltValueField(wireName: r'last_name')
  String? get lastName;

  /// Primary phone number
  @BuiltValueField(wireName: r'phone_primary')
  String? get phonePrimary;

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
  UpdateGuardianDtoPreferredContactMethodEnum? get preferredContactMethod;
  // enum preferredContactMethodEnum {  sms,  email,  phone_call,  whatsapp,  in_app,  };

  /// Opt-in for SMS notifications
  @BuiltValueField(wireName: r'sms_opt_in')
  bool? get smsOptIn;

  /// Opt-in for email notifications
  @BuiltValueField(wireName: r'email_opt_in')
  bool? get emailOptIn;

  UpdateGuardianDto._();

  factory UpdateGuardianDto([void updates(UpdateGuardianDtoBuilder b)]) = _$UpdateGuardianDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateGuardianDtoBuilder b) => b
      ..preferredLanguage = 'en'
      ..preferredContactMethod = UpdateGuardianDtoPreferredContactMethodEnum.valueOf('sms')
      ..smsOptIn = true
      ..emailOptIn = true;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateGuardianDto> get serializer => _$UpdateGuardianDtoSerializer();
}

class _$UpdateGuardianDtoSerializer implements PrimitiveSerializer<UpdateGuardianDto> {
  @override
  final Iterable<Type> types = const [UpdateGuardianDto, _$UpdateGuardianDto];

  @override
  final String wireName = r'UpdateGuardianDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateGuardianDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.tenantId != null) {
      yield r'tenant_id';
      yield serializers.serialize(
        object.tenantId,
        specifiedType: const FullType(String),
      );
    }
    if (object.organizationId != null) {
      yield r'organization_id';
      yield serializers.serialize(
        object.organizationId,
        specifiedType: const FullType(String),
      );
    }
    if (object.userId != null) {
      yield r'user_id';
      yield serializers.serialize(
        object.userId,
        specifiedType: const FullType(String),
      );
    }
    if (object.title != null) {
      yield r'title';
      yield serializers.serialize(
        object.title,
        specifiedType: const FullType(UpdateGuardianDtoTitleEnum),
      );
    }
    if (object.firstName != null) {
      yield r'first_name';
      yield serializers.serialize(
        object.firstName,
        specifiedType: const FullType(String),
      );
    }
    if (object.lastName != null) {
      yield r'last_name';
      yield serializers.serialize(
        object.lastName,
        specifiedType: const FullType(String),
      );
    }
    if (object.phonePrimary != null) {
      yield r'phone_primary';
      yield serializers.serialize(
        object.phonePrimary,
        specifiedType: const FullType(String),
      );
    }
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
        specifiedType: const FullType(UpdateGuardianDtoPreferredContactMethodEnum),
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
    UpdateGuardianDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object, specifiedType: specifiedType).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required UpdateGuardianDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'tenant_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.tenantId = valueDes;
          break;
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'user_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.userId = valueDes;
          break;
        case r'title':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(UpdateGuardianDtoTitleEnum),
          ) as UpdateGuardianDtoTitleEnum;
          result.title = valueDes;
          break;
        case r'first_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.firstName = valueDes;
          break;
        case r'last_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.lastName = valueDes;
          break;
        case r'phone_primary':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.phonePrimary = valueDes;
          break;
        case r'phone_secondary':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.phoneSecondary = valueDes;
          break;
        case r'email':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.email = valueDes;
          break;
        case r'address':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.address = valueDes;
          break;
        case r'city':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.city = valueDes;
          break;
        case r'postal_code':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.postalCode = valueDes;
          break;
        case r'occupation':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.occupation = valueDes;
          break;
        case r'employer':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.employer = valueDes;
          break;
        case r'work_phone':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.workPhone = valueDes;
          break;
        case r'national_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.nationalId = valueDes;
          break;
        case r'photo_url':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.photoUrl = valueDes;
          break;
        case r'preferred_language':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.preferredLanguage = valueDes;
          break;
        case r'preferred_contact_method':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(UpdateGuardianDtoPreferredContactMethodEnum),
          ) as UpdateGuardianDtoPreferredContactMethodEnum;
          result.preferredContactMethod = valueDes;
          break;
        case r'sms_opt_in':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.smsOptIn = valueDes;
          break;
        case r'email_opt_in':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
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
  UpdateGuardianDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateGuardianDtoBuilder();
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

class UpdateGuardianDtoTitleEnum extends EnumClass {

  /// Guardian title
  @BuiltValueEnumConst(wireName: r'Mr')
  static const UpdateGuardianDtoTitleEnum mr = _$updateGuardianDtoTitleEnum_mr;
  /// Guardian title
  @BuiltValueEnumConst(wireName: r'Mrs')
  static const UpdateGuardianDtoTitleEnum mrs = _$updateGuardianDtoTitleEnum_mrs;
  /// Guardian title
  @BuiltValueEnumConst(wireName: r'Ms')
  static const UpdateGuardianDtoTitleEnum ms = _$updateGuardianDtoTitleEnum_ms;
  /// Guardian title
  @BuiltValueEnumConst(wireName: r'Dr')
  static const UpdateGuardianDtoTitleEnum dr = _$updateGuardianDtoTitleEnum_dr;
  /// Guardian title
  @BuiltValueEnumConst(wireName: r'Prof')
  static const UpdateGuardianDtoTitleEnum prof = _$updateGuardianDtoTitleEnum_prof;
  /// Guardian title
  @BuiltValueEnumConst(wireName: r'Rev')
  static const UpdateGuardianDtoTitleEnum rev = _$updateGuardianDtoTitleEnum_rev;

  static Serializer<UpdateGuardianDtoTitleEnum> get serializer => _$updateGuardianDtoTitleEnumSerializer;

  const UpdateGuardianDtoTitleEnum._(String name): super(name);

  static BuiltSet<UpdateGuardianDtoTitleEnum> get values => _$updateGuardianDtoTitleEnumValues;
  static UpdateGuardianDtoTitleEnum valueOf(String name) => _$updateGuardianDtoTitleEnumValueOf(name);
}

class UpdateGuardianDtoPreferredContactMethodEnum extends EnumClass {

  /// Preferred contact method
  @BuiltValueEnumConst(wireName: r'sms')
  static const UpdateGuardianDtoPreferredContactMethodEnum sms = _$updateGuardianDtoPreferredContactMethodEnum_sms;
  /// Preferred contact method
  @BuiltValueEnumConst(wireName: r'email')
  static const UpdateGuardianDtoPreferredContactMethodEnum email = _$updateGuardianDtoPreferredContactMethodEnum_email;
  /// Preferred contact method
  @BuiltValueEnumConst(wireName: r'phone_call')
  static const UpdateGuardianDtoPreferredContactMethodEnum phoneCall = _$updateGuardianDtoPreferredContactMethodEnum_phoneCall;
  /// Preferred contact method
  @BuiltValueEnumConst(wireName: r'whatsapp')
  static const UpdateGuardianDtoPreferredContactMethodEnum whatsapp = _$updateGuardianDtoPreferredContactMethodEnum_whatsapp;
  /// Preferred contact method
  @BuiltValueEnumConst(wireName: r'in_app')
  static const UpdateGuardianDtoPreferredContactMethodEnum inApp = _$updateGuardianDtoPreferredContactMethodEnum_inApp;

  static Serializer<UpdateGuardianDtoPreferredContactMethodEnum> get serializer => _$updateGuardianDtoPreferredContactMethodEnumSerializer;

  const UpdateGuardianDtoPreferredContactMethodEnum._(String name): super(name);

  static BuiltSet<UpdateGuardianDtoPreferredContactMethodEnum> get values => _$updateGuardianDtoPreferredContactMethodEnumValues;
  static UpdateGuardianDtoPreferredContactMethodEnum valueOf(String name) => _$updateGuardianDtoPreferredContactMethodEnumValueOf(name);
}

