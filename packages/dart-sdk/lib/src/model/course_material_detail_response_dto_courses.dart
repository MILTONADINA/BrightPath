//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'course_material_detail_response_dto_courses.g.dart';

/// Course name and code
///
/// Properties:
/// * [name]
/// * [code]
@BuiltValue()
abstract class CourseMaterialDetailResponseDtoCourses
    implements
        Built<
          CourseMaterialDetailResponseDtoCourses,
          CourseMaterialDetailResponseDtoCoursesBuilder
        > {
  @BuiltValueField(wireName: r'name')
  String? get name;

  @BuiltValueField(wireName: r'code')
  String? get code;

  CourseMaterialDetailResponseDtoCourses._();

  factory CourseMaterialDetailResponseDtoCourses([
    void updates(CourseMaterialDetailResponseDtoCoursesBuilder b),
  ]) = _$CourseMaterialDetailResponseDtoCourses;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CourseMaterialDetailResponseDtoCoursesBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CourseMaterialDetailResponseDtoCourses> get serializer =>
      _$CourseMaterialDetailResponseDtoCoursesSerializer();
}

class _$CourseMaterialDetailResponseDtoCoursesSerializer
    implements PrimitiveSerializer<CourseMaterialDetailResponseDtoCourses> {
  @override
  final Iterable<Type> types = const [
    CourseMaterialDetailResponseDtoCourses,
    _$CourseMaterialDetailResponseDtoCourses,
  ];

  @override
  final String wireName = r'CourseMaterialDetailResponseDtoCourses';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CourseMaterialDetailResponseDtoCourses object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.name != null) {
      yield r'name';
      yield serializers.serialize(
        object.name,
        specifiedType: const FullType(String),
      );
    }
    if (object.code != null) {
      yield r'code';
      yield serializers.serialize(
        object.code,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CourseMaterialDetailResponseDtoCourses object, {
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
    required CourseMaterialDetailResponseDtoCoursesBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.name = valueDes;
          break;
        case r'code':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.code = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CourseMaterialDetailResponseDtoCourses deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CourseMaterialDetailResponseDtoCoursesBuilder();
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
