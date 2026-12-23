//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/academic_year_create_view_dto.dart';
import 'package:brightpath_api/src/model/academic_setup_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_year_page_dto.g.dart';

/// AcademicYearPageDto
///
/// Properties:
/// * [pagination]
/// * [data]
/// * [meta]
@BuiltValue()
abstract class AcademicYearPageDto
    implements Built<AcademicYearPageDto, AcademicYearPageDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  AcademicYearPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<AcademicYearCreateViewDto> get data;

  @BuiltValueField(wireName: r'meta')
  AcademicSetupPageMetaDto get meta;

  AcademicYearPageDto._();

  factory AcademicYearPageDto([void updates(AcademicYearPageDtoBuilder b)]) =
      _$AcademicYearPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicYearPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicYearPageDto> get serializer =>
      _$AcademicYearPageDtoSerializer();
}

class _$AcademicYearPageDtoSerializer
    implements PrimitiveSerializer<AcademicYearPageDto> {
  @override
  final Iterable<Type> types = const [
    AcademicYearPageDto,
    _$AcademicYearPageDto
  ];

  @override
  final String wireName = r'AcademicYearPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicYearPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(AcademicYearPageDtoPaginationEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(AcademicYearCreateViewDto)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(AcademicSetupPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AcademicYearPageDto object, {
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
    required AcademicYearPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(AcademicYearPageDtoPaginationEnum),
          ) as AcademicYearPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(AcademicYearCreateViewDto)]),
          ) as BuiltList<AcademicYearCreateViewDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(AcademicSetupPageMetaDto),
          ) as AcademicSetupPageMetaDto;
          result.meta.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AcademicYearPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicYearPageDtoBuilder();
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

class AcademicYearPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const AcademicYearPageDtoPaginationEnum LIVE_KEYSET =
      _$academicYearPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<AcademicYearPageDtoPaginationEnum> get serializer =>
      _$academicYearPageDtoPaginationEnumSerializer;

  const AcademicYearPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<AcademicYearPageDtoPaginationEnum> get values =>
      _$academicYearPageDtoPaginationEnumValues;
  static AcademicYearPageDtoPaginationEnum valueOf(String name) =>
      _$academicYearPageDtoPaginationEnumValueOf(name);
}
