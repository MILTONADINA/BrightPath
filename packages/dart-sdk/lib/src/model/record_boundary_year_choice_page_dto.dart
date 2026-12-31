//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/record_boundary_year_choice_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/academic_version_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundary_year_choice_page_dto.g.dart';

/// RecordBoundaryYearChoicePageDto
///
/// Properties:
/// * [data]
/// * [pagination]
/// * [meta]
@BuiltValue()
abstract class RecordBoundaryYearChoicePageDto
    implements
        Built<RecordBoundaryYearChoicePageDto,
            RecordBoundaryYearChoicePageDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<RecordBoundaryYearChoiceDto> get data;

  @BuiltValueField(wireName: r'pagination')
  RecordBoundaryYearChoicePageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'meta')
  AcademicVersionPageMetaDto get meta;

  RecordBoundaryYearChoicePageDto._();

  factory RecordBoundaryYearChoicePageDto(
          [void updates(RecordBoundaryYearChoicePageDtoBuilder b)]) =
      _$RecordBoundaryYearChoicePageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordBoundaryYearChoicePageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundaryYearChoicePageDto> get serializer =>
      _$RecordBoundaryYearChoicePageDtoSerializer();
}

class _$RecordBoundaryYearChoicePageDtoSerializer
    implements PrimitiveSerializer<RecordBoundaryYearChoicePageDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundaryYearChoicePageDto,
    _$RecordBoundaryYearChoicePageDto
  ];

  @override
  final String wireName = r'RecordBoundaryYearChoicePageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundaryYearChoicePageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(RecordBoundaryYearChoiceDto)]),
    );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType:
          const FullType(RecordBoundaryYearChoicePageDtoPaginationEnum),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(AcademicVersionPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordBoundaryYearChoicePageDto object, {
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
    required RecordBoundaryYearChoicePageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(RecordBoundaryYearChoiceDto)]),
          ) as BuiltList<RecordBoundaryYearChoiceDto>;
          result.data.replace(valueDes);
          break;
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(RecordBoundaryYearChoicePageDtoPaginationEnum),
          ) as RecordBoundaryYearChoicePageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(AcademicVersionPageMetaDto),
          ) as AcademicVersionPageMetaDto;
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
  RecordBoundaryYearChoicePageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundaryYearChoicePageDtoBuilder();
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

class RecordBoundaryYearChoicePageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const RecordBoundaryYearChoicePageDtoPaginationEnum LIVE_KEYSET =
      _$recordBoundaryYearChoicePageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<RecordBoundaryYearChoicePageDtoPaginationEnum>
      get serializer =>
          _$recordBoundaryYearChoicePageDtoPaginationEnumSerializer;

  const RecordBoundaryYearChoicePageDtoPaginationEnum._(String name)
      : super(name);

  static BuiltSet<RecordBoundaryYearChoicePageDtoPaginationEnum> get values =>
      _$recordBoundaryYearChoicePageDtoPaginationEnumValues;
  static RecordBoundaryYearChoicePageDtoPaginationEnum valueOf(String name) =>
      _$recordBoundaryYearChoicePageDtoPaginationEnumValueOf(name);
}
