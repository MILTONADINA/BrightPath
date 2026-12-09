//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/course_material_row_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/course_materials_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'course_materials_by_courses_page_dto.g.dart';

/// CourseMaterialsByCoursesPageDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class CourseMaterialsByCoursesPageDto
    implements
        Built<
          CourseMaterialsByCoursesPageDto,
          CourseMaterialsByCoursesPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<CourseMaterialRowDto> get data;

  @BuiltValueField(wireName: r'meta')
  CourseMaterialsPageMetaDto get meta;

  CourseMaterialsByCoursesPageDto._();

  factory CourseMaterialsByCoursesPageDto([
    void updates(CourseMaterialsByCoursesPageDtoBuilder b),
  ]) = _$CourseMaterialsByCoursesPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CourseMaterialsByCoursesPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CourseMaterialsByCoursesPageDto> get serializer =>
      _$CourseMaterialsByCoursesPageDtoSerializer();
}

class _$CourseMaterialsByCoursesPageDtoSerializer
    implements PrimitiveSerializer<CourseMaterialsByCoursesPageDto> {
  @override
  final Iterable<Type> types = const [
    CourseMaterialsByCoursesPageDto,
    _$CourseMaterialsByCoursesPageDto,
  ];

  @override
  final String wireName = r'CourseMaterialsByCoursesPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CourseMaterialsByCoursesPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(CourseMaterialRowDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(CourseMaterialsPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CourseMaterialsByCoursesPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required CourseMaterialsByCoursesPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(CourseMaterialRowDto),
                    ]),
                  )
                  as BuiltList<CourseMaterialRowDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(CourseMaterialsPageMetaDto),
                  )
                  as CourseMaterialsPageMetaDto;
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
  CourseMaterialsByCoursesPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CourseMaterialsByCoursesPageDtoBuilder();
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
