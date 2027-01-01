//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/grade_level_school_meta_dto.dart';
import 'package:brightpath_api/src/model/grade_level_school_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'grade_level_school_page_dto.g.dart';

/// GradeLevelSchoolPageDto
///
/// Properties:
/// * [data]
/// * [meta]
/// * [pagination]
@BuiltValue()
abstract class GradeLevelSchoolPageDto
    implements Built<GradeLevelSchoolPageDto, GradeLevelSchoolPageDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<GradeLevelSchoolDto> get data;

  @BuiltValueField(wireName: r'meta')
  GradeLevelSchoolMetaDto get meta;

  @BuiltValueField(wireName: r'pagination')
  GradeLevelSchoolPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  GradeLevelSchoolPageDto._();

  factory GradeLevelSchoolPageDto(
          [void updates(GradeLevelSchoolPageDtoBuilder b)]) =
      _$GradeLevelSchoolPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GradeLevelSchoolPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GradeLevelSchoolPageDto> get serializer =>
      _$GradeLevelSchoolPageDtoSerializer();
}

class _$GradeLevelSchoolPageDtoSerializer
    implements PrimitiveSerializer<GradeLevelSchoolPageDto> {
  @override
  final Iterable<Type> types = const [
    GradeLevelSchoolPageDto,
    _$GradeLevelSchoolPageDto
  ];

  @override
  final String wireName = r'GradeLevelSchoolPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GradeLevelSchoolPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [FullType(GradeLevelSchoolDto)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(GradeLevelSchoolMetaDto),
    );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(GradeLevelSchoolPageDtoPaginationEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    GradeLevelSchoolPageDto object, {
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
    required GradeLevelSchoolPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(GradeLevelSchoolDto)]),
          ) as BuiltList<GradeLevelSchoolDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(GradeLevelSchoolMetaDto),
          ) as GradeLevelSchoolMetaDto;
          result.meta.replace(valueDes);
          break;
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(GradeLevelSchoolPageDtoPaginationEnum),
          ) as GradeLevelSchoolPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  GradeLevelSchoolPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GradeLevelSchoolPageDtoBuilder();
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

class GradeLevelSchoolPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const GradeLevelSchoolPageDtoPaginationEnum LIVE_KEYSET =
      _$gradeLevelSchoolPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<GradeLevelSchoolPageDtoPaginationEnum> get serializer =>
      _$gradeLevelSchoolPageDtoPaginationEnumSerializer;

  const GradeLevelSchoolPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<GradeLevelSchoolPageDtoPaginationEnum> get values =>
      _$gradeLevelSchoolPageDtoPaginationEnumValues;
  static GradeLevelSchoolPageDtoPaginationEnum valueOf(String name) =>
      _$gradeLevelSchoolPageDtoPaginationEnumValueOf(name);
}
