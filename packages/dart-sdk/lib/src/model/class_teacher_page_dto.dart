//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/class_teacher_section_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/class_teacher_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'class_teacher_page_dto.g.dart';

/// ClassTeacherPageDto
///
/// Properties:
/// * [pagination]
/// * [data]
/// * [meta]
@BuiltValue()
abstract class ClassTeacherPageDto
    implements Built<ClassTeacherPageDto, ClassTeacherPageDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  ClassTeacherPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<ClassTeacherSectionDto> get data;

  @BuiltValueField(wireName: r'meta')
  ClassTeacherPageMetaDto get meta;

  ClassTeacherPageDto._();

  factory ClassTeacherPageDto([void updates(ClassTeacherPageDtoBuilder b)]) =
      _$ClassTeacherPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ClassTeacherPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ClassTeacherPageDto> get serializer =>
      _$ClassTeacherPageDtoSerializer();
}

class _$ClassTeacherPageDtoSerializer
    implements PrimitiveSerializer<ClassTeacherPageDto> {
  @override
  final Iterable<Type> types = const [
    ClassTeacherPageDto,
    _$ClassTeacherPageDto
  ];

  @override
  final String wireName = r'ClassTeacherPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ClassTeacherPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(ClassTeacherPageDtoPaginationEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(ClassTeacherSectionDto)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(ClassTeacherPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ClassTeacherPageDto object, {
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
    required ClassTeacherPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(ClassTeacherPageDtoPaginationEnum),
          ) as ClassTeacherPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(ClassTeacherSectionDto)]),
          ) as BuiltList<ClassTeacherSectionDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(ClassTeacherPageMetaDto),
          ) as ClassTeacherPageMetaDto;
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
  ClassTeacherPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ClassTeacherPageDtoBuilder();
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

class ClassTeacherPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const ClassTeacherPageDtoPaginationEnum LIVE_KEYSET =
      _$classTeacherPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<ClassTeacherPageDtoPaginationEnum> get serializer =>
      _$classTeacherPageDtoPaginationEnumSerializer;

  const ClassTeacherPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<ClassTeacherPageDtoPaginationEnum> get values =>
      _$classTeacherPageDtoPaginationEnumValues;
  static ClassTeacherPageDtoPaginationEnum valueOf(String name) =>
      _$classTeacherPageDtoPaginationEnumValueOf(name);
}
