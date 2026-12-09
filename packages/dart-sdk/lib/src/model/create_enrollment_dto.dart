//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_enrollment_dto.g.dart';

/// CreateEnrollmentDto
///
/// Properties:
/// * [studentId] - Student identifier
/// * [classSectionId] - Class section identifier
/// * [gradeLevelId] - Grade level identifier
/// * [academicYearId] - Academic year identifier
/// * [enrollmentDate] - Enrollment date in ISO 8601 format
@BuiltValue()
abstract class CreateEnrollmentDto
    implements Built<CreateEnrollmentDto, CreateEnrollmentDtoBuilder> {
  /// Student identifier
  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  /// Class section identifier
  @BuiltValueField(wireName: r'class_section_id')
  String get classSectionId;

  /// Grade level identifier
  @BuiltValueField(wireName: r'grade_level_id')
  String get gradeLevelId;

  /// Academic year identifier
  @BuiltValueField(wireName: r'academic_year_id')
  String get academicYearId;

  /// Enrollment date in ISO 8601 format
  @BuiltValueField(wireName: r'enrollment_date')
  String? get enrollmentDate;

  CreateEnrollmentDto._();

  factory CreateEnrollmentDto([void updates(CreateEnrollmentDtoBuilder b)]) =
      _$CreateEnrollmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateEnrollmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateEnrollmentDto> get serializer =>
      _$CreateEnrollmentDtoSerializer();
}

class _$CreateEnrollmentDtoSerializer
    implements PrimitiveSerializer<CreateEnrollmentDto> {
  @override
  final Iterable<Type> types = const [
    CreateEnrollmentDto,
    _$CreateEnrollmentDto,
  ];

  @override
  final String wireName = r'CreateEnrollmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateEnrollmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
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
    yield r'grade_level_id';
    yield serializers.serialize(
      object.gradeLevelId,
      specifiedType: const FullType(String),
    );
    yield r'academic_year_id';
    yield serializers.serialize(
      object.academicYearId,
      specifiedType: const FullType(String),
    );
    if (object.enrollmentDate != null) {
      yield r'enrollment_date';
      yield serializers.serialize(
        object.enrollmentDate,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateEnrollmentDto object, {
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
    required CreateEnrollmentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
        case r'grade_level_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.gradeLevelId = valueDes;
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
        case r'enrollment_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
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
  CreateEnrollmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateEnrollmentDtoBuilder();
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
