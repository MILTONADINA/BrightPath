//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/class_form_page_meta_dto.dart';
import 'package:brightpath_api/src/model/class_form_class_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'class_form_class_page_dto.g.dart';

/// ClassFormClassPageDto
///
/// Properties:
/// * [data]
/// * [pagination]
/// * [meta]
@BuiltValue()
abstract class ClassFormClassPageDto
    implements Built<ClassFormClassPageDto, ClassFormClassPageDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<ClassFormClassDto> get data;

  @BuiltValueField(wireName: r'pagination')
  ClassFormClassPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'meta')
  ClassFormPageMetaDto get meta;

  ClassFormClassPageDto._();

  factory ClassFormClassPageDto(
      [void updates(ClassFormClassPageDtoBuilder b)]) = _$ClassFormClassPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ClassFormClassPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ClassFormClassPageDto> get serializer =>
      _$ClassFormClassPageDtoSerializer();
}

class _$ClassFormClassPageDtoSerializer
    implements PrimitiveSerializer<ClassFormClassPageDto> {
  @override
  final Iterable<Type> types = const [
    ClassFormClassPageDto,
    _$ClassFormClassPageDto
  ];

  @override
  final String wireName = r'ClassFormClassPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ClassFormClassPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [FullType(ClassFormClassDto)]),
    );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(ClassFormClassPageDtoPaginationEnum),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(ClassFormPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ClassFormClassPageDto object, {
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
    required ClassFormClassPageDtoBuilder result,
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
                const FullType(BuiltList, [FullType(ClassFormClassDto)]),
          ) as BuiltList<ClassFormClassDto>;
          result.data.replace(valueDes);
          break;
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(ClassFormClassPageDtoPaginationEnum),
          ) as ClassFormClassPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(ClassFormPageMetaDto),
          ) as ClassFormPageMetaDto;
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
  ClassFormClassPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ClassFormClassPageDtoBuilder();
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

class ClassFormClassPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const ClassFormClassPageDtoPaginationEnum LIVE_KEYSET =
      _$classFormClassPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<ClassFormClassPageDtoPaginationEnum> get serializer =>
      _$classFormClassPageDtoPaginationEnumSerializer;

  const ClassFormClassPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<ClassFormClassPageDtoPaginationEnum> get values =>
      _$classFormClassPageDtoPaginationEnumValues;
  static ClassFormClassPageDtoPaginationEnum valueOf(String name) =>
      _$classFormClassPageDtoPaginationEnumValueOf(name);
}
