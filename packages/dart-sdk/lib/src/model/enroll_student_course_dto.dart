//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'enroll_student_course_dto.g.dart';

/// EnrollStudentCourseDto
///
/// Properties:
/// * [studentId] - Student ID
/// * [courseId] - Course ID
@BuiltValue()
abstract class EnrollStudentCourseDto
    implements Built<EnrollStudentCourseDto, EnrollStudentCourseDtoBuilder> {
  /// Student ID
  @BuiltValueField(wireName: r'studentId')
  String get studentId;

  /// Course ID
  @BuiltValueField(wireName: r'courseId')
  String get courseId;

  EnrollStudentCourseDto._();

  factory EnrollStudentCourseDto([
    void updates(EnrollStudentCourseDtoBuilder b),
  ]) = _$EnrollStudentCourseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EnrollStudentCourseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EnrollStudentCourseDto> get serializer =>
      _$EnrollStudentCourseDtoSerializer();
}

class _$EnrollStudentCourseDtoSerializer
    implements PrimitiveSerializer<EnrollStudentCourseDto> {
  @override
  final Iterable<Type> types = const [
    EnrollStudentCourseDto,
    _$EnrollStudentCourseDto,
  ];

  @override
  final String wireName = r'EnrollStudentCourseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EnrollStudentCourseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'studentId';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'courseId';
    yield serializers.serialize(
      object.courseId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EnrollStudentCourseDto object, {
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
    required EnrollStudentCourseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'studentId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'courseId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.courseId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EnrollStudentCourseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EnrollStudentCourseDtoBuilder();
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
