//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/academic_structure_school_assignment_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_structure_school_assignment_page_dto.g.dart';

/// AcademicStructureSchoolAssignmentPageDto
///
/// Properties:
/// * [pagination]
/// * [items]
/// * [hasMore]
/// * [nextCursor]
@BuiltValue()
abstract class AcademicStructureSchoolAssignmentPageDto
    implements
        Built<AcademicStructureSchoolAssignmentPageDto,
            AcademicStructureSchoolAssignmentPageDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  AcademicStructureSchoolAssignmentPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'items')
  BuiltList<AcademicStructureSchoolAssignmentDto> get items;

  @BuiltValueField(wireName: r'has_more')
  bool get hasMore;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  AcademicStructureSchoolAssignmentPageDto._();

  factory AcademicStructureSchoolAssignmentPageDto(
          [void updates(AcademicStructureSchoolAssignmentPageDtoBuilder b)]) =
      _$AcademicStructureSchoolAssignmentPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicStructureSchoolAssignmentPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicStructureSchoolAssignmentPageDto> get serializer =>
      _$AcademicStructureSchoolAssignmentPageDtoSerializer();
}

class _$AcademicStructureSchoolAssignmentPageDtoSerializer
    implements PrimitiveSerializer<AcademicStructureSchoolAssignmentPageDto> {
  @override
  final Iterable<Type> types = const [
    AcademicStructureSchoolAssignmentPageDto,
    _$AcademicStructureSchoolAssignmentPageDto
  ];

  @override
  final String wireName = r'AcademicStructureSchoolAssignmentPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicStructureSchoolAssignmentPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(
          AcademicStructureSchoolAssignmentPageDtoPaginationEnum),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(
          BuiltList, [FullType(AcademicStructureSchoolAssignmentDto)]),
    );
    yield r'has_more';
    yield serializers.serialize(
      object.hasMore,
      specifiedType: const FullType(bool),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    AcademicStructureSchoolAssignmentPageDto object, {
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
    required AcademicStructureSchoolAssignmentPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                AcademicStructureSchoolAssignmentPageDtoPaginationEnum),
          ) as AcademicStructureSchoolAssignmentPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(AcademicStructureSchoolAssignmentDto)]),
          ) as BuiltList<AcademicStructureSchoolAssignmentDto>;
          result.items.replace(valueDes);
          break;
        case r'has_more':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.hasMore = valueDes;
          break;
        case r'next_cursor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AcademicStructureSchoolAssignmentPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicStructureSchoolAssignmentPageDtoBuilder();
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

class AcademicStructureSchoolAssignmentPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const AcademicStructureSchoolAssignmentPageDtoPaginationEnum
      LIVE_KEYSET =
      _$academicStructureSchoolAssignmentPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<AcademicStructureSchoolAssignmentPageDtoPaginationEnum>
      get serializer =>
          _$academicStructureSchoolAssignmentPageDtoPaginationEnumSerializer;

  const AcademicStructureSchoolAssignmentPageDtoPaginationEnum._(String name)
      : super(name);

  static BuiltSet<AcademicStructureSchoolAssignmentPageDtoPaginationEnum>
      get values =>
          _$academicStructureSchoolAssignmentPageDtoPaginationEnumValues;
  static AcademicStructureSchoolAssignmentPageDtoPaginationEnum valueOf(
          String name) =>
      _$academicStructureSchoolAssignmentPageDtoPaginationEnumValueOf(name);
}
