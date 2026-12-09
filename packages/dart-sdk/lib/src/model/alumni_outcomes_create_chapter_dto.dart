//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_outcomes_create_chapter_dto.g.dart';

/// AlumniOutcomesCreateChapterDto
///
/// Properties:
/// * [organizationId]
/// * [intentId] - One intent per chapter creation
/// * [name]
/// * [regionLevel]
/// * [regionCode] - ISO 3166 country or subdivision code
/// * [international] - International chapter (outside the school country)
/// * [purposeGrantRef] - Purpose grant reference
/// * [cohortGrantRef] - Cohort grant reference
@BuiltValue()
abstract class AlumniOutcomesCreateChapterDto
    implements
        Built<
          AlumniOutcomesCreateChapterDto,
          AlumniOutcomesCreateChapterDtoBuilder
        > {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// One intent per chapter creation
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'region_level')
  AlumniOutcomesCreateChapterDtoRegionLevelEnum get regionLevel;
  // enum regionLevelEnum {  COUNTRY,  REGION,  };

  /// ISO 3166 country or subdivision code
  @BuiltValueField(wireName: r'region_code')
  String get regionCode;

  /// International chapter (outside the school country)
  @BuiltValueField(wireName: r'international')
  bool get international;

  /// Purpose grant reference
  @BuiltValueField(wireName: r'purpose_grant_ref')
  String get purposeGrantRef;

  /// Cohort grant reference
  @BuiltValueField(wireName: r'cohort_grant_ref')
  String get cohortGrantRef;

  AlumniOutcomesCreateChapterDto._();

  factory AlumniOutcomesCreateChapterDto([
    void updates(AlumniOutcomesCreateChapterDtoBuilder b),
  ]) = _$AlumniOutcomesCreateChapterDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniOutcomesCreateChapterDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniOutcomesCreateChapterDto> get serializer =>
      _$AlumniOutcomesCreateChapterDtoSerializer();
}

class _$AlumniOutcomesCreateChapterDtoSerializer
    implements PrimitiveSerializer<AlumniOutcomesCreateChapterDto> {
  @override
  final Iterable<Type> types = const [
    AlumniOutcomesCreateChapterDto,
    _$AlumniOutcomesCreateChapterDto,
  ];

  @override
  final String wireName = r'AlumniOutcomesCreateChapterDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniOutcomesCreateChapterDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'region_level';
    yield serializers.serialize(
      object.regionLevel,
      specifiedType: const FullType(
        AlumniOutcomesCreateChapterDtoRegionLevelEnum,
      ),
    );
    yield r'region_code';
    yield serializers.serialize(
      object.regionCode,
      specifiedType: const FullType(String),
    );
    yield r'international';
    yield serializers.serialize(
      object.international,
      specifiedType: const FullType(bool),
    );
    yield r'purpose_grant_ref';
    yield serializers.serialize(
      object.purposeGrantRef,
      specifiedType: const FullType(String),
    );
    yield r'cohort_grant_ref';
    yield serializers.serialize(
      object.cohortGrantRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniOutcomesCreateChapterDto object, {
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
    required AlumniOutcomesCreateChapterDtoBuilder result,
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
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'region_level':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniOutcomesCreateChapterDtoRegionLevelEnum,
                    ),
                  )
                  as AlumniOutcomesCreateChapterDtoRegionLevelEnum;
          result.regionLevel = valueDes;
          break;
        case r'region_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.regionCode = valueDes;
          break;
        case r'international':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.international = valueDes;
          break;
        case r'purpose_grant_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purposeGrantRef = valueDes;
          break;
        case r'cohort_grant_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.cohortGrantRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniOutcomesCreateChapterDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniOutcomesCreateChapterDtoBuilder();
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

class AlumniOutcomesCreateChapterDtoRegionLevelEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'COUNTRY')
  static const AlumniOutcomesCreateChapterDtoRegionLevelEnum COUNTRY =
      _$alumniOutcomesCreateChapterDtoRegionLevelEnum_COUNTRY;
  @BuiltValueEnumConst(wireName: r'REGION')
  static const AlumniOutcomesCreateChapterDtoRegionLevelEnum REGION =
      _$alumniOutcomesCreateChapterDtoRegionLevelEnum_REGION;

  static Serializer<AlumniOutcomesCreateChapterDtoRegionLevelEnum>
  get serializer => _$alumniOutcomesCreateChapterDtoRegionLevelEnumSerializer;

  const AlumniOutcomesCreateChapterDtoRegionLevelEnum._(String name)
    : super(name);

  static BuiltSet<AlumniOutcomesCreateChapterDtoRegionLevelEnum> get values =>
      _$alumniOutcomesCreateChapterDtoRegionLevelEnumValues;
  static AlumniOutcomesCreateChapterDtoRegionLevelEnum valueOf(String name) =>
      _$alumniOutcomesCreateChapterDtoRegionLevelEnumValueOf(name);
}
