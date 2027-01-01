//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tenancy_lifecycle_create_school_dto.g.dart';

/// TenancyLifecycleCreateSchoolDto
///
/// Properties:
/// * [address] - School address
/// * [phone] - School phone number
/// * [email] - School email address
/// * [city] - City, county, or region
/// * [country] - Supported ISO 3166-1 alpha-2 country preset identifier
/// * [groupRootId] - Group root organization id (same tenant)
/// * [displayName]
/// * [schoolType]
/// * [institutionLevel] - Institution level of the new leaf (schools.level). Omitted leaves it unset, which keeps level-gated school-model operations closed; it is never derived from school_type.
/// * [intentId] - Stable client intent id (1-128 chars)
@BuiltValue()
abstract class TenancyLifecycleCreateSchoolDto
    implements
        Built<TenancyLifecycleCreateSchoolDto,
            TenancyLifecycleCreateSchoolDtoBuilder> {
  /// School address
  @BuiltValueField(wireName: r'address')
  String? get address;

  /// School phone number
  @BuiltValueField(wireName: r'phone')
  String? get phone;

  /// School email address
  @BuiltValueField(wireName: r'email')
  String? get email;

  /// City, county, or region
  @BuiltValueField(wireName: r'city')
  String? get city;

  /// Supported ISO 3166-1 alpha-2 country preset identifier
  @BuiltValueField(wireName: r'country')
  String? get country;

  /// Group root organization id (same tenant)
  @BuiltValueField(wireName: r'group_root_id')
  String get groupRootId;

  @BuiltValueField(wireName: r'display_name')
  String get displayName;

  @BuiltValueField(wireName: r'school_type')
  TenancyLifecycleCreateSchoolDtoSchoolTypeEnum get schoolType;
  // enum schoolTypeEnum {  pre_primary,  primary,  secondary,  tertiary,  k12,  };

  /// Institution level of the new leaf (schools.level). Omitted leaves it unset, which keeps level-gated school-model operations closed; it is never derived from school_type.
  @BuiltValueField(wireName: r'institution_level')
  TenancyLifecycleCreateSchoolDtoInstitutionLevelEnum? get institutionLevel;
  // enum institutionLevelEnum {  pre-primary,  primary,  junior-secondary,  secondary,  tvet,  tertiary,  university,  postgraduate,  };

  /// Stable client intent id (1-128 chars)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  TenancyLifecycleCreateSchoolDto._();

  factory TenancyLifecycleCreateSchoolDto(
          [void updates(TenancyLifecycleCreateSchoolDtoBuilder b)]) =
      _$TenancyLifecycleCreateSchoolDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TenancyLifecycleCreateSchoolDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TenancyLifecycleCreateSchoolDto> get serializer =>
      _$TenancyLifecycleCreateSchoolDtoSerializer();
}

class _$TenancyLifecycleCreateSchoolDtoSerializer
    implements PrimitiveSerializer<TenancyLifecycleCreateSchoolDto> {
  @override
  final Iterable<Type> types = const [
    TenancyLifecycleCreateSchoolDto,
    _$TenancyLifecycleCreateSchoolDto
  ];

  @override
  final String wireName = r'TenancyLifecycleCreateSchoolDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TenancyLifecycleCreateSchoolDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.address != null) {
      yield r'address';
      yield serializers.serialize(
        object.address,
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
    if (object.city != null) {
      yield r'city';
      yield serializers.serialize(
        object.city,
        specifiedType: const FullType(String),
      );
    }
    if (object.country != null) {
      yield r'country';
      yield serializers.serialize(
        object.country,
        specifiedType: const FullType(String),
      );
    }
    yield r'group_root_id';
    yield serializers.serialize(
      object.groupRootId,
      specifiedType: const FullType(String),
    );
    yield r'display_name';
    yield serializers.serialize(
      object.displayName,
      specifiedType: const FullType(String),
    );
    yield r'school_type';
    yield serializers.serialize(
      object.schoolType,
      specifiedType:
          const FullType(TenancyLifecycleCreateSchoolDtoSchoolTypeEnum),
    );
    if (object.institutionLevel != null) {
      yield r'institution_level';
      yield serializers.serialize(
        object.institutionLevel,
        specifiedType:
            const FullType(TenancyLifecycleCreateSchoolDtoInstitutionLevelEnum),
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
    TenancyLifecycleCreateSchoolDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required TenancyLifecycleCreateSchoolDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'address':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.address = valueDes;
          break;
        case r'phone':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.phone = valueDes;
          break;
        case r'email':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.email = valueDes;
          break;
        case r'city':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.city = valueDes;
          break;
        case r'country':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.country = valueDes;
          break;
        case r'group_root_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.groupRootId = valueDes;
          break;
        case r'display_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.displayName = valueDes;
          break;
        case r'school_type':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(TenancyLifecycleCreateSchoolDtoSchoolTypeEnum),
          ) as TenancyLifecycleCreateSchoolDtoSchoolTypeEnum;
          result.schoolType = valueDes;
          break;
        case r'institution_level':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                TenancyLifecycleCreateSchoolDtoInstitutionLevelEnum),
          ) as TenancyLifecycleCreateSchoolDtoInstitutionLevelEnum;
          result.institutionLevel = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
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
  TenancyLifecycleCreateSchoolDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TenancyLifecycleCreateSchoolDtoBuilder();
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

class TenancyLifecycleCreateSchoolDtoSchoolTypeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'pre_primary')
  static const TenancyLifecycleCreateSchoolDtoSchoolTypeEnum prePrimary =
      _$tenancyLifecycleCreateSchoolDtoSchoolTypeEnum_prePrimary;
  @BuiltValueEnumConst(wireName: r'primary')
  static const TenancyLifecycleCreateSchoolDtoSchoolTypeEnum primary =
      _$tenancyLifecycleCreateSchoolDtoSchoolTypeEnum_primary;
  @BuiltValueEnumConst(wireName: r'secondary')
  static const TenancyLifecycleCreateSchoolDtoSchoolTypeEnum secondary =
      _$tenancyLifecycleCreateSchoolDtoSchoolTypeEnum_secondary;
  @BuiltValueEnumConst(wireName: r'tertiary')
  static const TenancyLifecycleCreateSchoolDtoSchoolTypeEnum tertiary =
      _$tenancyLifecycleCreateSchoolDtoSchoolTypeEnum_tertiary;
  @BuiltValueEnumConst(wireName: r'k12')
  static const TenancyLifecycleCreateSchoolDtoSchoolTypeEnum k12 =
      _$tenancyLifecycleCreateSchoolDtoSchoolTypeEnum_k12;

  static Serializer<TenancyLifecycleCreateSchoolDtoSchoolTypeEnum>
      get serializer =>
          _$tenancyLifecycleCreateSchoolDtoSchoolTypeEnumSerializer;

  const TenancyLifecycleCreateSchoolDtoSchoolTypeEnum._(String name)
      : super(name);

  static BuiltSet<TenancyLifecycleCreateSchoolDtoSchoolTypeEnum> get values =>
      _$tenancyLifecycleCreateSchoolDtoSchoolTypeEnumValues;
  static TenancyLifecycleCreateSchoolDtoSchoolTypeEnum valueOf(String name) =>
      _$tenancyLifecycleCreateSchoolDtoSchoolTypeEnumValueOf(name);
}

class TenancyLifecycleCreateSchoolDtoInstitutionLevelEnum extends EnumClass {
  /// Institution level of the new leaf (schools.level). Omitted leaves it unset, which keeps level-gated school-model operations closed; it is never derived from school_type.
  @BuiltValueEnumConst(wireName: r'pre-primary')
  static const TenancyLifecycleCreateSchoolDtoInstitutionLevelEnum prePrimary =
      _$tenancyLifecycleCreateSchoolDtoInstitutionLevelEnum_prePrimary;

  /// Institution level of the new leaf (schools.level). Omitted leaves it unset, which keeps level-gated school-model operations closed; it is never derived from school_type.
  @BuiltValueEnumConst(wireName: r'primary')
  static const TenancyLifecycleCreateSchoolDtoInstitutionLevelEnum primary =
      _$tenancyLifecycleCreateSchoolDtoInstitutionLevelEnum_primary;

  /// Institution level of the new leaf (schools.level). Omitted leaves it unset, which keeps level-gated school-model operations closed; it is never derived from school_type.
  @BuiltValueEnumConst(wireName: r'junior-secondary')
  static const TenancyLifecycleCreateSchoolDtoInstitutionLevelEnum
      juniorSecondary =
      _$tenancyLifecycleCreateSchoolDtoInstitutionLevelEnum_juniorSecondary;

  /// Institution level of the new leaf (schools.level). Omitted leaves it unset, which keeps level-gated school-model operations closed; it is never derived from school_type.
  @BuiltValueEnumConst(wireName: r'secondary')
  static const TenancyLifecycleCreateSchoolDtoInstitutionLevelEnum secondary =
      _$tenancyLifecycleCreateSchoolDtoInstitutionLevelEnum_secondary;

  /// Institution level of the new leaf (schools.level). Omitted leaves it unset, which keeps level-gated school-model operations closed; it is never derived from school_type.
  @BuiltValueEnumConst(wireName: r'tvet')
  static const TenancyLifecycleCreateSchoolDtoInstitutionLevelEnum tvet =
      _$tenancyLifecycleCreateSchoolDtoInstitutionLevelEnum_tvet;

  /// Institution level of the new leaf (schools.level). Omitted leaves it unset, which keeps level-gated school-model operations closed; it is never derived from school_type.
  @BuiltValueEnumConst(wireName: r'tertiary')
  static const TenancyLifecycleCreateSchoolDtoInstitutionLevelEnum tertiary =
      _$tenancyLifecycleCreateSchoolDtoInstitutionLevelEnum_tertiary;

  /// Institution level of the new leaf (schools.level). Omitted leaves it unset, which keeps level-gated school-model operations closed; it is never derived from school_type.
  @BuiltValueEnumConst(wireName: r'university')
  static const TenancyLifecycleCreateSchoolDtoInstitutionLevelEnum university =
      _$tenancyLifecycleCreateSchoolDtoInstitutionLevelEnum_university;

  /// Institution level of the new leaf (schools.level). Omitted leaves it unset, which keeps level-gated school-model operations closed; it is never derived from school_type.
  @BuiltValueEnumConst(wireName: r'postgraduate')
  static const TenancyLifecycleCreateSchoolDtoInstitutionLevelEnum
      postgraduate =
      _$tenancyLifecycleCreateSchoolDtoInstitutionLevelEnum_postgraduate;

  static Serializer<TenancyLifecycleCreateSchoolDtoInstitutionLevelEnum>
      get serializer =>
          _$tenancyLifecycleCreateSchoolDtoInstitutionLevelEnumSerializer;

  const TenancyLifecycleCreateSchoolDtoInstitutionLevelEnum._(String name)
      : super(name);

  static BuiltSet<TenancyLifecycleCreateSchoolDtoInstitutionLevelEnum>
      get values => _$tenancyLifecycleCreateSchoolDtoInstitutionLevelEnumValues;
  static TenancyLifecycleCreateSchoolDtoInstitutionLevelEnum valueOf(
          String name) =>
      _$tenancyLifecycleCreateSchoolDtoInstitutionLevelEnumValueOf(name);
}
