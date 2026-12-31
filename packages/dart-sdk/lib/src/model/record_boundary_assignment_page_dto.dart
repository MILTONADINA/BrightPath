//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/academic_version_page_meta_dto.dart';
import 'package:brightpath_api/src/model/record_boundary_assignment_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundary_assignment_page_dto.g.dart';

/// RecordBoundaryAssignmentPageDto
///
/// Properties:
/// * [pagination]
/// * [data]
/// * [meta]
@BuiltValue()
abstract class RecordBoundaryAssignmentPageDto
    implements
        Built<RecordBoundaryAssignmentPageDto,
            RecordBoundaryAssignmentPageDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  RecordBoundaryAssignmentPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<RecordBoundaryAssignmentViewDto> get data;

  @BuiltValueField(wireName: r'meta')
  AcademicVersionPageMetaDto get meta;

  RecordBoundaryAssignmentPageDto._();

  factory RecordBoundaryAssignmentPageDto(
          [void updates(RecordBoundaryAssignmentPageDtoBuilder b)]) =
      _$RecordBoundaryAssignmentPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordBoundaryAssignmentPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundaryAssignmentPageDto> get serializer =>
      _$RecordBoundaryAssignmentPageDtoSerializer();
}

class _$RecordBoundaryAssignmentPageDtoSerializer
    implements PrimitiveSerializer<RecordBoundaryAssignmentPageDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundaryAssignmentPageDto,
    _$RecordBoundaryAssignmentPageDto
  ];

  @override
  final String wireName = r'RecordBoundaryAssignmentPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundaryAssignmentPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType:
          const FullType(RecordBoundaryAssignmentPageDtoPaginationEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(
          BuiltList, [FullType(RecordBoundaryAssignmentViewDto)]),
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
    RecordBoundaryAssignmentPageDto object, {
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
    required RecordBoundaryAssignmentPageDtoBuilder result,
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
                const FullType(RecordBoundaryAssignmentPageDtoPaginationEnum),
          ) as RecordBoundaryAssignmentPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(RecordBoundaryAssignmentViewDto)]),
          ) as BuiltList<RecordBoundaryAssignmentViewDto>;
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
  RecordBoundaryAssignmentPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundaryAssignmentPageDtoBuilder();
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

class RecordBoundaryAssignmentPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const RecordBoundaryAssignmentPageDtoPaginationEnum LIVE_KEYSET =
      _$recordBoundaryAssignmentPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<RecordBoundaryAssignmentPageDtoPaginationEnum>
      get serializer =>
          _$recordBoundaryAssignmentPageDtoPaginationEnumSerializer;

  const RecordBoundaryAssignmentPageDtoPaginationEnum._(String name)
      : super(name);

  static BuiltSet<RecordBoundaryAssignmentPageDtoPaginationEnum> get values =>
      _$recordBoundaryAssignmentPageDtoPaginationEnumValues;
  static RecordBoundaryAssignmentPageDtoPaginationEnum valueOf(String name) =>
      _$recordBoundaryAssignmentPageDtoPaginationEnumValueOf(name);
}
