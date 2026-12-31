//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/assignable_teacher_page_meta_dto.dart';
import 'package:brightpath_api/src/model/assignable_teacher_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'assignable_teacher_page_dto.g.dart';

/// AssignableTeacherPageDto
///
/// Properties:
/// * [pagination]
/// * [data]
/// * [meta]
@BuiltValue()
abstract class AssignableTeacherPageDto
    implements
        Built<AssignableTeacherPageDto, AssignableTeacherPageDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  AssignableTeacherPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<AssignableTeacherDto> get data;

  @BuiltValueField(wireName: r'meta')
  AssignableTeacherPageMetaDto get meta;

  AssignableTeacherPageDto._();

  factory AssignableTeacherPageDto(
          [void updates(AssignableTeacherPageDtoBuilder b)]) =
      _$AssignableTeacherPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssignableTeacherPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssignableTeacherPageDto> get serializer =>
      _$AssignableTeacherPageDtoSerializer();
}

class _$AssignableTeacherPageDtoSerializer
    implements PrimitiveSerializer<AssignableTeacherPageDto> {
  @override
  final Iterable<Type> types = const [
    AssignableTeacherPageDto,
    _$AssignableTeacherPageDto
  ];

  @override
  final String wireName = r'AssignableTeacherPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssignableTeacherPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(AssignableTeacherPageDtoPaginationEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(AssignableTeacherDto)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(AssignableTeacherPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssignableTeacherPageDto object, {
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
    required AssignableTeacherPageDtoBuilder result,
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
                const FullType(AssignableTeacherPageDtoPaginationEnum),
          ) as AssignableTeacherPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(AssignableTeacherDto)]),
          ) as BuiltList<AssignableTeacherDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(AssignableTeacherPageMetaDto),
          ) as AssignableTeacherPageMetaDto;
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
  AssignableTeacherPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssignableTeacherPageDtoBuilder();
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

class AssignableTeacherPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const AssignableTeacherPageDtoPaginationEnum LIVE_KEYSET =
      _$assignableTeacherPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<AssignableTeacherPageDtoPaginationEnum> get serializer =>
      _$assignableTeacherPageDtoPaginationEnumSerializer;

  const AssignableTeacherPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<AssignableTeacherPageDtoPaginationEnum> get values =>
      _$assignableTeacherPageDtoPaginationEnumValues;
  static AssignableTeacherPageDtoPaginationEnum valueOf(String name) =>
      _$assignableTeacherPageDtoPaginationEnumValueOf(name);
}
