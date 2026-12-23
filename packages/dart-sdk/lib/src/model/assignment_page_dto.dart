//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/assignment_list_item_dto.dart';
import 'package:brightpath_api/src/model/duty_assignment_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'assignment_page_dto.g.dart';

/// AssignmentPageDto
///
/// Properties:
/// * [pagination]
/// * [pagingMode]
/// * [data]
/// * [meta]
@BuiltValue()
abstract class AssignmentPageDto
    implements Built<AssignmentPageDto, AssignmentPageDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  AssignmentPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'paging_mode')
  AssignmentPageDtoPagingModeEnum get pagingMode;
  // enum pagingModeEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<AssignmentListItemDto> get data;

  @BuiltValueField(wireName: r'meta')
  DutyAssignmentPageMetaDto get meta;

  AssignmentPageDto._();

  factory AssignmentPageDto([void updates(AssignmentPageDtoBuilder b)]) =
      _$AssignmentPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssignmentPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssignmentPageDto> get serializer =>
      _$AssignmentPageDtoSerializer();
}

class _$AssignmentPageDtoSerializer
    implements PrimitiveSerializer<AssignmentPageDto> {
  @override
  final Iterable<Type> types = const [AssignmentPageDto, _$AssignmentPageDto];

  @override
  final String wireName = r'AssignmentPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssignmentPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(AssignmentPageDtoPaginationEnum),
    );
    yield r'paging_mode';
    yield serializers.serialize(
      object.pagingMode,
      specifiedType: const FullType(AssignmentPageDtoPagingModeEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(AssignmentListItemDto)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(DutyAssignmentPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssignmentPageDto object, {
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
    required AssignmentPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(AssignmentPageDtoPaginationEnum),
          ) as AssignmentPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'paging_mode':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(AssignmentPageDtoPagingModeEnum),
          ) as AssignmentPageDtoPagingModeEnum;
          result.pagingMode = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(AssignmentListItemDto)]),
          ) as BuiltList<AssignmentListItemDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DutyAssignmentPageMetaDto),
          ) as DutyAssignmentPageMetaDto;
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
  AssignmentPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssignmentPageDtoBuilder();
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

class AssignmentPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const AssignmentPageDtoPaginationEnum LIVE_KEYSET =
      _$assignmentPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<AssignmentPageDtoPaginationEnum> get serializer =>
      _$assignmentPageDtoPaginationEnumSerializer;

  const AssignmentPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<AssignmentPageDtoPaginationEnum> get values =>
      _$assignmentPageDtoPaginationEnumValues;
  static AssignmentPageDtoPaginationEnum valueOf(String name) =>
      _$assignmentPageDtoPaginationEnumValueOf(name);
}

class AssignmentPageDtoPagingModeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const AssignmentPageDtoPagingModeEnum LIVE_KEYSET =
      _$assignmentPageDtoPagingModeEnum_LIVE_KEYSET;

  static Serializer<AssignmentPageDtoPagingModeEnum> get serializer =>
      _$assignmentPageDtoPagingModeEnumSerializer;

  const AssignmentPageDtoPagingModeEnum._(String name) : super(name);

  static BuiltSet<AssignmentPageDtoPagingModeEnum> get values =>
      _$assignmentPageDtoPagingModeEnumValues;
  static AssignmentPageDtoPagingModeEnum valueOf(String name) =>
      _$assignmentPageDtoPagingModeEnumValueOf(name);
}
