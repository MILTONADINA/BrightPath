//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/record_boundary_staff_choice_dto.dart';
import 'package:brightpath_api/src/model/academic_version_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundary_staff_choice_page_dto.g.dart';

/// RecordBoundaryStaffChoicePageDto
///
/// Properties:
/// * [data]
/// * [pagination]
/// * [meta]
@BuiltValue()
abstract class RecordBoundaryStaffChoicePageDto
    implements
        Built<RecordBoundaryStaffChoicePageDto,
            RecordBoundaryStaffChoicePageDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<RecordBoundaryStaffChoiceDto> get data;

  @BuiltValueField(wireName: r'pagination')
  RecordBoundaryStaffChoicePageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'meta')
  AcademicVersionPageMetaDto get meta;

  RecordBoundaryStaffChoicePageDto._();

  factory RecordBoundaryStaffChoicePageDto(
          [void updates(RecordBoundaryStaffChoicePageDtoBuilder b)]) =
      _$RecordBoundaryStaffChoicePageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordBoundaryStaffChoicePageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundaryStaffChoicePageDto> get serializer =>
      _$RecordBoundaryStaffChoicePageDtoSerializer();
}

class _$RecordBoundaryStaffChoicePageDtoSerializer
    implements PrimitiveSerializer<RecordBoundaryStaffChoicePageDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundaryStaffChoicePageDto,
    _$RecordBoundaryStaffChoicePageDto
  ];

  @override
  final String wireName = r'RecordBoundaryStaffChoicePageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundaryStaffChoicePageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(RecordBoundaryStaffChoiceDto)]),
    );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType:
          const FullType(RecordBoundaryStaffChoicePageDtoPaginationEnum),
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
    RecordBoundaryStaffChoicePageDto object, {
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
    required RecordBoundaryStaffChoicePageDtoBuilder result,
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
                BuiltList, [FullType(RecordBoundaryStaffChoiceDto)]),
          ) as BuiltList<RecordBoundaryStaffChoiceDto>;
          result.data.replace(valueDes);
          break;
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(RecordBoundaryStaffChoicePageDtoPaginationEnum),
          ) as RecordBoundaryStaffChoicePageDtoPaginationEnum;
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
  RecordBoundaryStaffChoicePageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundaryStaffChoicePageDtoBuilder();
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

class RecordBoundaryStaffChoicePageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const RecordBoundaryStaffChoicePageDtoPaginationEnum LIVE_KEYSET =
      _$recordBoundaryStaffChoicePageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<RecordBoundaryStaffChoicePageDtoPaginationEnum>
      get serializer =>
          _$recordBoundaryStaffChoicePageDtoPaginationEnumSerializer;

  const RecordBoundaryStaffChoicePageDtoPaginationEnum._(String name)
      : super(name);

  static BuiltSet<RecordBoundaryStaffChoicePageDtoPaginationEnum> get values =>
      _$recordBoundaryStaffChoicePageDtoPaginationEnumValues;
  static RecordBoundaryStaffChoicePageDtoPaginationEnum valueOf(String name) =>
      _$recordBoundaryStaffChoicePageDtoPaginationEnumValueOf(name);
}
