//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/alumni_outcomes_disclosed_cell_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_outcomes_geography_projection_dto.g.dart';

/// AlumniOutcomesGeographyProjectionDto
///
/// Properties:
/// * [level]
/// * [asOf]
/// * [regions]
/// * [total]
/// * [personMarkers] - Always empty
@BuiltValue()
abstract class AlumniOutcomesGeographyProjectionDto
    implements
        Built<
          AlumniOutcomesGeographyProjectionDto,
          AlumniOutcomesGeographyProjectionDtoBuilder
        > {
  @BuiltValueField(wireName: r'level')
  AlumniOutcomesGeographyProjectionDtoLevelEnum get level;
  // enum levelEnum {  COUNTRY,  REGION,  CITY,  PRECISE,  };

  @BuiltValueField(wireName: r'as_of')
  DateTime? get asOf;

  @BuiltValueField(wireName: r'regions')
  BuiltList<AlumniOutcomesDisclosedCellDto> get regions;

  @BuiltValueField(wireName: r'total')
  num? get total;

  /// Always empty
  @BuiltValueField(wireName: r'person_markers')
  BuiltList<String> get personMarkers;

  AlumniOutcomesGeographyProjectionDto._();

  factory AlumniOutcomesGeographyProjectionDto([
    void updates(AlumniOutcomesGeographyProjectionDtoBuilder b),
  ]) = _$AlumniOutcomesGeographyProjectionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniOutcomesGeographyProjectionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniOutcomesGeographyProjectionDto> get serializer =>
      _$AlumniOutcomesGeographyProjectionDtoSerializer();
}

class _$AlumniOutcomesGeographyProjectionDtoSerializer
    implements PrimitiveSerializer<AlumniOutcomesGeographyProjectionDto> {
  @override
  final Iterable<Type> types = const [
    AlumniOutcomesGeographyProjectionDto,
    _$AlumniOutcomesGeographyProjectionDto,
  ];

  @override
  final String wireName = r'AlumniOutcomesGeographyProjectionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniOutcomesGeographyProjectionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'level';
    yield serializers.serialize(
      object.level,
      specifiedType: const FullType(
        AlumniOutcomesGeographyProjectionDtoLevelEnum,
      ),
    );
    yield r'as_of';
    yield object.asOf == null
        ? null
        : serializers.serialize(
            object.asOf,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'regions';
    yield serializers.serialize(
      object.regions,
      specifiedType: const FullType(BuiltList, [
        FullType(AlumniOutcomesDisclosedCellDto),
      ]),
    );
    yield r'total';
    yield object.total == null
        ? null
        : serializers.serialize(
            object.total,
            specifiedType: const FullType.nullable(num),
          );
    yield r'person_markers';
    yield serializers.serialize(
      object.personMarkers,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniOutcomesGeographyProjectionDto object, {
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
    required AlumniOutcomesGeographyProjectionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'level':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniOutcomesGeographyProjectionDtoLevelEnum,
                    ),
                  )
                  as AlumniOutcomesGeographyProjectionDtoLevelEnum;
          result.level = valueDes;
          break;
        case r'as_of':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.asOf = valueDes;
          break;
        case r'regions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AlumniOutcomesDisclosedCellDto),
                    ]),
                  )
                  as BuiltList<AlumniOutcomesDisclosedCellDto>;
          result.regions.replace(valueDes);
          break;
        case r'total':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.total = valueDes;
          break;
        case r'person_markers':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.personMarkers.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniOutcomesGeographyProjectionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniOutcomesGeographyProjectionDtoBuilder();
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

class AlumniOutcomesGeographyProjectionDtoLevelEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'COUNTRY')
  static const AlumniOutcomesGeographyProjectionDtoLevelEnum COUNTRY =
      _$alumniOutcomesGeographyProjectionDtoLevelEnum_COUNTRY;
  @BuiltValueEnumConst(wireName: r'REGION')
  static const AlumniOutcomesGeographyProjectionDtoLevelEnum REGION =
      _$alumniOutcomesGeographyProjectionDtoLevelEnum_REGION;
  @BuiltValueEnumConst(wireName: r'CITY')
  static const AlumniOutcomesGeographyProjectionDtoLevelEnum CITY =
      _$alumniOutcomesGeographyProjectionDtoLevelEnum_CITY;
  @BuiltValueEnumConst(wireName: r'PRECISE')
  static const AlumniOutcomesGeographyProjectionDtoLevelEnum PRECISE =
      _$alumniOutcomesGeographyProjectionDtoLevelEnum_PRECISE;

  static Serializer<AlumniOutcomesGeographyProjectionDtoLevelEnum>
  get serializer => _$alumniOutcomesGeographyProjectionDtoLevelEnumSerializer;

  const AlumniOutcomesGeographyProjectionDtoLevelEnum._(String name)
    : super(name);

  static BuiltSet<AlumniOutcomesGeographyProjectionDtoLevelEnum> get values =>
      _$alumniOutcomesGeographyProjectionDtoLevelEnumValues;
  static AlumniOutcomesGeographyProjectionDtoLevelEnum valueOf(String name) =>
      _$alumniOutcomesGeographyProjectionDtoLevelEnumValueOf(name);
}
