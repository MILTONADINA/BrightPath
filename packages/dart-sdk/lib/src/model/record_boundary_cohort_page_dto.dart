//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/academic_version_page_meta_dto.dart';
import 'package:brightpath_api/src/model/record_boundary_cohort_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundary_cohort_page_dto.g.dart';

/// RecordBoundaryCohortPageDto
///
/// Properties:
/// * [pagination]
/// * [data]
/// * [meta]
@BuiltValue()
abstract class RecordBoundaryCohortPageDto
    implements
        Built<RecordBoundaryCohortPageDto, RecordBoundaryCohortPageDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  RecordBoundaryCohortPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<RecordBoundaryCohortViewDto> get data;

  @BuiltValueField(wireName: r'meta')
  AcademicVersionPageMetaDto get meta;

  RecordBoundaryCohortPageDto._();

  factory RecordBoundaryCohortPageDto(
          [void updates(RecordBoundaryCohortPageDtoBuilder b)]) =
      _$RecordBoundaryCohortPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordBoundaryCohortPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundaryCohortPageDto> get serializer =>
      _$RecordBoundaryCohortPageDtoSerializer();
}

class _$RecordBoundaryCohortPageDtoSerializer
    implements PrimitiveSerializer<RecordBoundaryCohortPageDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundaryCohortPageDto,
    _$RecordBoundaryCohortPageDto
  ];

  @override
  final String wireName = r'RecordBoundaryCohortPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundaryCohortPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(RecordBoundaryCohortPageDtoPaginationEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(RecordBoundaryCohortViewDto)]),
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
    RecordBoundaryCohortPageDto object, {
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
    required RecordBoundaryCohortPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(RecordBoundaryCohortPageDtoPaginationEnum),
          ) as RecordBoundaryCohortPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(RecordBoundaryCohortViewDto)]),
          ) as BuiltList<RecordBoundaryCohortViewDto>;
          result.data.replace(valueDes);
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
  RecordBoundaryCohortPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundaryCohortPageDtoBuilder();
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

class RecordBoundaryCohortPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const RecordBoundaryCohortPageDtoPaginationEnum LIVE_KEYSET =
      _$recordBoundaryCohortPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<RecordBoundaryCohortPageDtoPaginationEnum> get serializer =>
      _$recordBoundaryCohortPageDtoPaginationEnumSerializer;

  const RecordBoundaryCohortPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<RecordBoundaryCohortPageDtoPaginationEnum> get values =>
      _$recordBoundaryCohortPageDtoPaginationEnumValues;
  static RecordBoundaryCohortPageDtoPaginationEnum valueOf(String name) =>
      _$recordBoundaryCohortPageDtoPaginationEnumValueOf(name);
}
