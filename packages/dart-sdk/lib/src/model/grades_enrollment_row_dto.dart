//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'grades_enrollment_row_dto.g.dart';

/// GradesEnrollmentRowDto
///
/// Properties:
/// * [id]
/// * [studentId]
/// * [courseId]
/// * [courseName]
/// * [courseCode]
/// * [creditHours]
/// * [grade]
/// * [gradePoints]
/// * [status]
/// * [enrolledAt]
/// * [academicPeriodVersionId]
@BuiltValue()
abstract class GradesEnrollmentRowDto
    implements Built<GradesEnrollmentRowDto, GradesEnrollmentRowDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'course_id')
  String get courseId;

  @BuiltValueField(wireName: r'course_name')
  String? get courseName;

  @BuiltValueField(wireName: r'course_code')
  String? get courseCode;

  @BuiltValueField(wireName: r'credit_hours')
  num get creditHours;

  @BuiltValueField(wireName: r'grade')
  String? get grade;

  @BuiltValueField(wireName: r'grade_points')
  num? get gradePoints;

  @BuiltValueField(wireName: r'status')
  String get status;

  @BuiltValueField(wireName: r'enrolled_at')
  DateTime get enrolledAt;

  @BuiltValueField(wireName: r'academic_period_version_id')
  String? get academicPeriodVersionId;

  GradesEnrollmentRowDto._();

  factory GradesEnrollmentRowDto(
          [void updates(GradesEnrollmentRowDtoBuilder b)]) =
      _$GradesEnrollmentRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GradesEnrollmentRowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GradesEnrollmentRowDto> get serializer =>
      _$GradesEnrollmentRowDtoSerializer();
}

class _$GradesEnrollmentRowDtoSerializer
    implements PrimitiveSerializer<GradesEnrollmentRowDto> {
  @override
  final Iterable<Type> types = const [
    GradesEnrollmentRowDto,
    _$GradesEnrollmentRowDto
  ];

  @override
  final String wireName = r'GradesEnrollmentRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GradesEnrollmentRowDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'course_id';
    yield serializers.serialize(
      object.courseId,
      specifiedType: const FullType(String),
    );
    if (object.courseName != null) {
      yield r'course_name';
      yield serializers.serialize(
        object.courseName,
        specifiedType: const FullType(String),
      );
    }
    if (object.courseCode != null) {
      yield r'course_code';
      yield serializers.serialize(
        object.courseCode,
        specifiedType: const FullType(String),
      );
    }
    yield r'credit_hours';
    yield serializers.serialize(
      object.creditHours,
      specifiedType: const FullType(num),
    );
    if (object.grade != null) {
      yield r'grade';
      yield serializers.serialize(
        object.grade,
        specifiedType: const FullType(String),
      );
    }
    if (object.gradePoints != null) {
      yield r'grade_points';
      yield serializers.serialize(
        object.gradePoints,
        specifiedType: const FullType(num),
      );
    }
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(String),
    );
    yield r'enrolled_at';
    yield serializers.serialize(
      object.enrolledAt,
      specifiedType: const FullType(DateTime),
    );
    if (object.academicPeriodVersionId != null) {
      yield r'academic_period_version_id';
      yield serializers.serialize(
        object.academicPeriodVersionId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    GradesEnrollmentRowDto object, {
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
    required GradesEnrollmentRowDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'student_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.studentId = valueDes;
          break;
        case r'course_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.courseId = valueDes;
          break;
        case r'course_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.courseName = valueDes;
          break;
        case r'course_code':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.courseCode = valueDes;
          break;
        case r'credit_hours':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.creditHours = valueDes;
          break;
        case r'grade':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.grade = valueDes;
          break;
        case r'grade_points':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.gradePoints = valueDes;
          break;
        case r'status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.status = valueDes;
          break;
        case r'enrolled_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.enrolledAt = valueDes;
          break;
        case r'academic_period_version_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.academicPeriodVersionId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  GradesEnrollmentRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GradesEnrollmentRowDtoBuilder();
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
