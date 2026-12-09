//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'student_enrollment_row_response_dto.g.dart';

/// StudentEnrollmentRowResponseDto
///
/// Properties:
/// * [id]
/// * [studentId]
/// * [classSectionId]
/// * [academicYearId]
/// * [gradeLevelId]
/// * [status]
/// * [enrollmentDate]
@BuiltValue()
abstract class StudentEnrollmentRowResponseDto
    implements
        Built<
          StudentEnrollmentRowResponseDto,
          StudentEnrollmentRowResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'class_section_id')
  String get classSectionId;

  @BuiltValueField(wireName: r'academic_year_id')
  String get academicYearId;

  @BuiltValueField(wireName: r'grade_level_id')
  String get gradeLevelId;

  @BuiltValueField(wireName: r'status')
  String get status;

  @BuiltValueField(wireName: r'enrollment_date')
  DateTime get enrollmentDate;

  StudentEnrollmentRowResponseDto._();

  factory StudentEnrollmentRowResponseDto([
    void updates(StudentEnrollmentRowResponseDtoBuilder b),
  ]) = _$StudentEnrollmentRowResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StudentEnrollmentRowResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StudentEnrollmentRowResponseDto> get serializer =>
      _$StudentEnrollmentRowResponseDtoSerializer();
}

class _$StudentEnrollmentRowResponseDtoSerializer
    implements PrimitiveSerializer<StudentEnrollmentRowResponseDto> {
  @override
  final Iterable<Type> types = const [
    StudentEnrollmentRowResponseDto,
    _$StudentEnrollmentRowResponseDto,
  ];

  @override
  final String wireName = r'StudentEnrollmentRowResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StudentEnrollmentRowResponseDto object, {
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
    yield r'class_section_id';
    yield serializers.serialize(
      object.classSectionId,
      specifiedType: const FullType(String),
    );
    yield r'academic_year_id';
    yield serializers.serialize(
      object.academicYearId,
      specifiedType: const FullType(String),
    );
    yield r'grade_level_id';
    yield serializers.serialize(
      object.gradeLevelId,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(String),
    );
    yield r'enrollment_date';
    yield serializers.serialize(
      object.enrollmentDate,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StudentEnrollmentRowResponseDto object, {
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
    required StudentEnrollmentRowResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'class_section_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.classSectionId = valueDes;
          break;
        case r'academic_year_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.academicYearId = valueDes;
          break;
        case r'grade_level_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.gradeLevelId = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.status = valueDes;
          break;
        case r'enrollment_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.enrollmentDate = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StudentEnrollmentRowResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StudentEnrollmentRowResponseDtoBuilder();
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
