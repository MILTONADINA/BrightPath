//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:brightpath_api/src/model/enrolled_course_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'student_course_enrollment_row_dto.g.dart';

/// StudentCourseEnrollmentRowDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [studentId]
/// * [courseId]
/// * [semesterId]
/// * [enrollmentDate]
/// * [status]
/// * [grade]
/// * [creditsEarned] - Decimal serialized as a string
/// * [createdAt]
/// * [updatedAt]
/// * [courses]
@BuiltValue()
abstract class StudentCourseEnrollmentRowDto
    implements
        Built<
          StudentCourseEnrollmentRowDto,
          StudentCourseEnrollmentRowDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'course_id')
  String get courseId;

  @BuiltValueField(wireName: r'semester_id')
  String? get semesterId;

  @BuiltValueField(wireName: r'enrollment_date')
  Date? get enrollmentDate;

  @BuiltValueField(wireName: r'status')
  String? get status;

  @BuiltValueField(wireName: r'grade')
  String? get grade;

  /// Decimal serialized as a string
  @BuiltValueField(wireName: r'credits_earned')
  String? get creditsEarned;

  @BuiltValueField(wireName: r'created_at')
  DateTime? get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime? get updatedAt;

  @BuiltValueField(wireName: r'courses')
  EnrolledCourseDto get courses;

  StudentCourseEnrollmentRowDto._();

  factory StudentCourseEnrollmentRowDto([
    void updates(StudentCourseEnrollmentRowDtoBuilder b),
  ]) = _$StudentCourseEnrollmentRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StudentCourseEnrollmentRowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StudentCourseEnrollmentRowDto> get serializer =>
      _$StudentCourseEnrollmentRowDtoSerializer();
}

class _$StudentCourseEnrollmentRowDtoSerializer
    implements PrimitiveSerializer<StudentCourseEnrollmentRowDto> {
  @override
  final Iterable<Type> types = const [
    StudentCourseEnrollmentRowDto,
    _$StudentCourseEnrollmentRowDto,
  ];

  @override
  final String wireName = r'StudentCourseEnrollmentRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StudentCourseEnrollmentRowDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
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
    yield r'semester_id';
    yield object.semesterId == null
        ? null
        : serializers.serialize(
            object.semesterId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'enrollment_date';
    yield object.enrollmentDate == null
        ? null
        : serializers.serialize(
            object.enrollmentDate,
            specifiedType: const FullType.nullable(Date),
          );
    yield r'status';
    yield object.status == null
        ? null
        : serializers.serialize(
            object.status,
            specifiedType: const FullType.nullable(String),
          );
    yield r'grade';
    yield object.grade == null
        ? null
        : serializers.serialize(
            object.grade,
            specifiedType: const FullType.nullable(String),
          );
    yield r'credits_earned';
    yield object.creditsEarned == null
        ? null
        : serializers.serialize(
            object.creditsEarned,
            specifiedType: const FullType.nullable(String),
          );
    yield r'created_at';
    yield object.createdAt == null
        ? null
        : serializers.serialize(
            object.createdAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'updated_at';
    yield object.updatedAt == null
        ? null
        : serializers.serialize(
            object.updatedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'courses';
    yield serializers.serialize(
      object.courses,
      specifiedType: const FullType(EnrolledCourseDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StudentCourseEnrollmentRowDto object, {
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
    required StudentCourseEnrollmentRowDtoBuilder result,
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
        case r'tenant_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.tenantId = valueDes;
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
        case r'semester_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.semesterId = valueDes;
          break;
        case r'enrollment_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(Date),
          ) as Date?;
          if (valueDes == null) continue;
          result.enrollmentDate = valueDes;
          break;
        case r'status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.status = valueDes;
          break;
        case r'grade':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.grade = valueDes;
          break;
        case r'credits_earned':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.creditsEarned = valueDes;
          break;
        case r'created_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
          result.createdAt = valueDes;
          break;
        case r'updated_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
          result.updatedAt = valueDes;
          break;
        case r'courses':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(EnrolledCourseDto),
          ) as EnrolledCourseDto;
          result.courses.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StudentCourseEnrollmentRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StudentCourseEnrollmentRowDtoBuilder();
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
