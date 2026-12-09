//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'initialize_org_dto.g.dart';

/// InitializeOrgDto
///
/// Properties:
/// * [setupType] - Type of organization setup
/// * [orgName] - Organization name
/// * [slug] - URL-friendly slug for the organization
/// * [countryPresetId] - Country preset identifier
/// * [currency] - Currency code (e.g. KES, USD)
/// * [timezone] - Timezone identifier (e.g. Africa/Nairobi)
/// * [locale] - Locale code (e.g. en, sw)
/// * [address] - Physical address
/// * [city] - City name
/// * [postalCode] - Postal / ZIP code
/// * [phone] - Phone number
/// * [email] - Contact email address
/// * [website] - Organization website URL
/// * [curriculum] - Curriculum type (e.g. CBC, O-Level)
/// * [schoolType] - Institution level / school type (pre_primary/primary/secondary/tertiary/k12)
/// * [institutionLevel] - Institution level of the standalone school leaf (schools.level). Omitted leaves it unset, which keeps level-gated school-model operations closed; it is never derived from schoolType.
/// * [boardingType] - Boarding type
/// * [gender] - Gender policy
/// * [capacity] - Student capacity
/// * [principalName] - Name of the principal
/// * [establishedYear] - Year the school was established
@BuiltValue()
abstract class InitializeOrgDto
    implements Built<InitializeOrgDto, InitializeOrgDtoBuilder> {
  /// Type of organization setup
  @BuiltValueField(wireName: r'setupType')
  InitializeOrgDtoSetupTypeEnum get setupType;
  // enum setupTypeEnum {  standalone,  group,  };

  /// Organization name
  @BuiltValueField(wireName: r'orgName')
  String get orgName;

  /// URL-friendly slug for the organization
  @BuiltValueField(wireName: r'slug')
  String get slug;

  /// Country preset identifier
  @BuiltValueField(wireName: r'countryPresetId')
  String get countryPresetId;

  /// Currency code (e.g. KES, USD)
  @BuiltValueField(wireName: r'currency')
  String get currency;

  /// Timezone identifier (e.g. Africa/Nairobi)
  @BuiltValueField(wireName: r'timezone')
  String get timezone;

  /// Locale code (e.g. en, sw)
  @BuiltValueField(wireName: r'locale')
  String get locale;

  /// Physical address
  @BuiltValueField(wireName: r'address')
  String? get address;

  /// City name
  @BuiltValueField(wireName: r'city')
  String? get city;

  /// Postal / ZIP code
  @BuiltValueField(wireName: r'postalCode')
  String? get postalCode;

  /// Phone number
  @BuiltValueField(wireName: r'phone')
  String? get phone;

  /// Contact email address
  @BuiltValueField(wireName: r'email')
  String? get email;

  /// Organization website URL
  @BuiltValueField(wireName: r'website')
  String? get website;

  /// Curriculum type (e.g. CBC, O-Level)
  @BuiltValueField(wireName: r'curriculum')
  String? get curriculum;

  /// Institution level / school type (pre_primary/primary/secondary/tertiary/k12)
  @BuiltValueField(wireName: r'schoolType')
  String? get schoolType;

  /// Institution level of the standalone school leaf (schools.level). Omitted leaves it unset, which keeps level-gated school-model operations closed; it is never derived from schoolType.
  @BuiltValueField(wireName: r'institutionLevel')
  InitializeOrgDtoInstitutionLevelEnum? get institutionLevel;
  // enum institutionLevelEnum {  pre-primary,  primary,  junior-secondary,  secondary,  tvet,  tertiary,  university,  postgraduate,  };

  /// Boarding type
  @BuiltValueField(wireName: r'boardingType')
  InitializeOrgDtoBoardingTypeEnum? get boardingType;
  // enum boardingTypeEnum {  day,  boarding,  mixed,  };

  /// Gender policy
  @BuiltValueField(wireName: r'gender')
  InitializeOrgDtoGenderEnum? get gender;
  // enum genderEnum {  co-ed,  boys,  girls,  };

  /// Student capacity
  @BuiltValueField(wireName: r'capacity')
  num? get capacity;

  /// Name of the principal
  @BuiltValueField(wireName: r'principalName')
  String? get principalName;

  /// Year the school was established
  @BuiltValueField(wireName: r'establishedYear')
  num? get establishedYear;

  InitializeOrgDto._();

  factory InitializeOrgDto([void updates(InitializeOrgDtoBuilder b)]) =
      _$InitializeOrgDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InitializeOrgDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InitializeOrgDto> get serializer =>
      _$InitializeOrgDtoSerializer();
}

class _$InitializeOrgDtoSerializer
    implements PrimitiveSerializer<InitializeOrgDto> {
  @override
  final Iterable<Type> types = const [InitializeOrgDto, _$InitializeOrgDto];

  @override
  final String wireName = r'InitializeOrgDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InitializeOrgDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'setupType';
    yield serializers.serialize(
      object.setupType,
      specifiedType: const FullType(InitializeOrgDtoSetupTypeEnum),
    );
    yield r'orgName';
    yield serializers.serialize(
      object.orgName,
      specifiedType: const FullType(String),
    );
    yield r'slug';
    yield serializers.serialize(
      object.slug,
      specifiedType: const FullType(String),
    );
    yield r'countryPresetId';
    yield serializers.serialize(
      object.countryPresetId,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'timezone';
    yield serializers.serialize(
      object.timezone,
      specifiedType: const FullType(String),
    );
    yield r'locale';
    yield serializers.serialize(
      object.locale,
      specifiedType: const FullType(String),
    );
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
      yield r'postalCode';
      yield serializers.serialize(
        object.postalCode,
        specifiedType: const FullType(String),
      );
    }
    if (object.phone != null) {
      yield r'phone';
      yield serializers.serialize(
        object.phone,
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
    if (object.website != null) {
      yield r'website';
      yield serializers.serialize(
        object.website,
        specifiedType: const FullType(String),
      );
    }
    if (object.curriculum != null) {
      yield r'curriculum';
      yield serializers.serialize(
        object.curriculum,
        specifiedType: const FullType(String),
      );
    }
    if (object.schoolType != null) {
      yield r'schoolType';
      yield serializers.serialize(
        object.schoolType,
        specifiedType: const FullType(String),
      );
    }
    if (object.institutionLevel != null) {
      yield r'institutionLevel';
      yield serializers.serialize(
        object.institutionLevel,
        specifiedType: const FullType(InitializeOrgDtoInstitutionLevelEnum),
      );
    }
    if (object.boardingType != null) {
      yield r'boardingType';
      yield serializers.serialize(
        object.boardingType,
        specifiedType: const FullType(InitializeOrgDtoBoardingTypeEnum),
      );
    }
    if (object.gender != null) {
      yield r'gender';
      yield serializers.serialize(
        object.gender,
        specifiedType: const FullType(InitializeOrgDtoGenderEnum),
      );
    }
    if (object.capacity != null) {
      yield r'capacity';
      yield serializers.serialize(
        object.capacity,
        specifiedType: const FullType(num),
      );
    }
    if (object.principalName != null) {
      yield r'principalName';
      yield serializers.serialize(
        object.principalName,
        specifiedType: const FullType(String),
      );
    }
    if (object.establishedYear != null) {
      yield r'establishedYear';
      yield serializers.serialize(
        object.establishedYear,
        specifiedType: const FullType(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    InitializeOrgDto object, {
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
    required InitializeOrgDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'setupType':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      InitializeOrgDtoSetupTypeEnum,
                    ),
                  )
                  as InitializeOrgDtoSetupTypeEnum;
          result.setupType = valueDes;
          break;
        case r'orgName':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.orgName = valueDes;
          break;
        case r'slug':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.slug = valueDes;
          break;
        case r'countryPresetId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.countryPresetId = valueDes;
          break;
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currency = valueDes;
          break;
        case r'timezone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.timezone = valueDes;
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
        case r'postalCode':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.postalCode = valueDes;
          break;
        case r'phone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.phone = valueDes;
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
        case r'website':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.website = valueDes;
          break;
        case r'curriculum':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.curriculum = valueDes;
          break;
        case r'schoolType':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.schoolType = valueDes;
          break;
        case r'institutionLevel':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      InitializeOrgDtoInstitutionLevelEnum,
                    ),
                  )
                  as InitializeOrgDtoInstitutionLevelEnum;
          result.institutionLevel = valueDes;
          break;
        case r'boardingType':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      InitializeOrgDtoBoardingTypeEnum,
                    ),
                  )
                  as InitializeOrgDtoBoardingTypeEnum;
          result.boardingType = valueDes;
          break;
        case r'gender':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(InitializeOrgDtoGenderEnum),
                  )
                  as InitializeOrgDtoGenderEnum;
          result.gender = valueDes;
          break;
        case r'capacity':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.capacity = valueDes;
          break;
        case r'principalName':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.principalName = valueDes;
          break;
        case r'establishedYear':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.establishedYear = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InitializeOrgDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InitializeOrgDtoBuilder();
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

class InitializeOrgDtoSetupTypeEnum extends EnumClass {
  /// Type of organization setup
  @BuiltValueEnumConst(wireName: r'standalone')
  static const InitializeOrgDtoSetupTypeEnum standalone =
      _$initializeOrgDtoSetupTypeEnum_standalone;

  /// Type of organization setup
  @BuiltValueEnumConst(wireName: r'group')
  static const InitializeOrgDtoSetupTypeEnum group =
      _$initializeOrgDtoSetupTypeEnum_group;

  static Serializer<InitializeOrgDtoSetupTypeEnum> get serializer =>
      _$initializeOrgDtoSetupTypeEnumSerializer;

  const InitializeOrgDtoSetupTypeEnum._(String name) : super(name);

  static BuiltSet<InitializeOrgDtoSetupTypeEnum> get values =>
      _$initializeOrgDtoSetupTypeEnumValues;
  static InitializeOrgDtoSetupTypeEnum valueOf(String name) =>
      _$initializeOrgDtoSetupTypeEnumValueOf(name);
}

class InitializeOrgDtoInstitutionLevelEnum extends EnumClass {
  /// Institution level of the standalone school leaf (schools.level). Omitted leaves it unset, which keeps level-gated school-model operations closed; it is never derived from schoolType.
  @BuiltValueEnumConst(wireName: r'pre-primary')
  static const InitializeOrgDtoInstitutionLevelEnum prePrimary =
      _$initializeOrgDtoInstitutionLevelEnum_prePrimary;

  /// Institution level of the standalone school leaf (schools.level). Omitted leaves it unset, which keeps level-gated school-model operations closed; it is never derived from schoolType.
  @BuiltValueEnumConst(wireName: r'primary')
  static const InitializeOrgDtoInstitutionLevelEnum primary =
      _$initializeOrgDtoInstitutionLevelEnum_primary;

  /// Institution level of the standalone school leaf (schools.level). Omitted leaves it unset, which keeps level-gated school-model operations closed; it is never derived from schoolType.
  @BuiltValueEnumConst(wireName: r'junior-secondary')
  static const InitializeOrgDtoInstitutionLevelEnum juniorSecondary =
      _$initializeOrgDtoInstitutionLevelEnum_juniorSecondary;

  /// Institution level of the standalone school leaf (schools.level). Omitted leaves it unset, which keeps level-gated school-model operations closed; it is never derived from schoolType.
  @BuiltValueEnumConst(wireName: r'secondary')
  static const InitializeOrgDtoInstitutionLevelEnum secondary =
      _$initializeOrgDtoInstitutionLevelEnum_secondary;

  /// Institution level of the standalone school leaf (schools.level). Omitted leaves it unset, which keeps level-gated school-model operations closed; it is never derived from schoolType.
  @BuiltValueEnumConst(wireName: r'tvet')
  static const InitializeOrgDtoInstitutionLevelEnum tvet =
      _$initializeOrgDtoInstitutionLevelEnum_tvet;

  /// Institution level of the standalone school leaf (schools.level). Omitted leaves it unset, which keeps level-gated school-model operations closed; it is never derived from schoolType.
  @BuiltValueEnumConst(wireName: r'tertiary')
  static const InitializeOrgDtoInstitutionLevelEnum tertiary =
      _$initializeOrgDtoInstitutionLevelEnum_tertiary;

  /// Institution level of the standalone school leaf (schools.level). Omitted leaves it unset, which keeps level-gated school-model operations closed; it is never derived from schoolType.
  @BuiltValueEnumConst(wireName: r'university')
  static const InitializeOrgDtoInstitutionLevelEnum university =
      _$initializeOrgDtoInstitutionLevelEnum_university;

  /// Institution level of the standalone school leaf (schools.level). Omitted leaves it unset, which keeps level-gated school-model operations closed; it is never derived from schoolType.
  @BuiltValueEnumConst(wireName: r'postgraduate')
  static const InitializeOrgDtoInstitutionLevelEnum postgraduate =
      _$initializeOrgDtoInstitutionLevelEnum_postgraduate;

  static Serializer<InitializeOrgDtoInstitutionLevelEnum> get serializer =>
      _$initializeOrgDtoInstitutionLevelEnumSerializer;

  const InitializeOrgDtoInstitutionLevelEnum._(String name) : super(name);

  static BuiltSet<InitializeOrgDtoInstitutionLevelEnum> get values =>
      _$initializeOrgDtoInstitutionLevelEnumValues;
  static InitializeOrgDtoInstitutionLevelEnum valueOf(String name) =>
      _$initializeOrgDtoInstitutionLevelEnumValueOf(name);
}

class InitializeOrgDtoBoardingTypeEnum extends EnumClass {
  /// Boarding type
  @BuiltValueEnumConst(wireName: r'day')
  static const InitializeOrgDtoBoardingTypeEnum day =
      _$initializeOrgDtoBoardingTypeEnum_day;

  /// Boarding type
  @BuiltValueEnumConst(wireName: r'boarding')
  static const InitializeOrgDtoBoardingTypeEnum boarding =
      _$initializeOrgDtoBoardingTypeEnum_boarding;

  /// Boarding type
  @BuiltValueEnumConst(wireName: r'mixed')
  static const InitializeOrgDtoBoardingTypeEnum mixed =
      _$initializeOrgDtoBoardingTypeEnum_mixed;

  static Serializer<InitializeOrgDtoBoardingTypeEnum> get serializer =>
      _$initializeOrgDtoBoardingTypeEnumSerializer;

  const InitializeOrgDtoBoardingTypeEnum._(String name) : super(name);

  static BuiltSet<InitializeOrgDtoBoardingTypeEnum> get values =>
      _$initializeOrgDtoBoardingTypeEnumValues;
  static InitializeOrgDtoBoardingTypeEnum valueOf(String name) =>
      _$initializeOrgDtoBoardingTypeEnumValueOf(name);
}

class InitializeOrgDtoGenderEnum extends EnumClass {
  /// Gender policy
  @BuiltValueEnumConst(wireName: r'co-ed')
  static const InitializeOrgDtoGenderEnum coEd =
      _$initializeOrgDtoGenderEnum_coEd;

  /// Gender policy
  @BuiltValueEnumConst(wireName: r'boys')
  static const InitializeOrgDtoGenderEnum boys =
      _$initializeOrgDtoGenderEnum_boys;

  /// Gender policy
  @BuiltValueEnumConst(wireName: r'girls')
  static const InitializeOrgDtoGenderEnum girls =
      _$initializeOrgDtoGenderEnum_girls;

  static Serializer<InitializeOrgDtoGenderEnum> get serializer =>
      _$initializeOrgDtoGenderEnumSerializer;

  const InitializeOrgDtoGenderEnum._(String name) : super(name);

  static BuiltSet<InitializeOrgDtoGenderEnum> get values =>
      _$initializeOrgDtoGenderEnumValues;
  static InitializeOrgDtoGenderEnum valueOf(String name) =>
      _$initializeOrgDtoGenderEnumValueOf(name);
}
