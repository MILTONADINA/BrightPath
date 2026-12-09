//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/student_grade_assessment_dto.dart';
import 'package:brightpath_api/src/model/student_grade_subject_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'student_grade_detailed_dto.g.dart';

/// StudentGradeDetailedDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [studentId]
/// * [subjectId]
/// * [assessmentId]
/// * [classSectionId]
/// * [organizationId] - FR-016: the school leaf inherited from the grade row’s owning class; null for an unresolved legacy row.
/// * [termId]
/// * [marksObtained] - Decimal(6,2) serialized as a JSON string.
/// * [maxMarks]
/// * [maxMarksExact] - FR-006 exact maximum: Decimal(12,4) serialized as a JSON string; null when no exact maximum was recorded.
/// * [percentage] - Decimal(5,2) serialized as a JSON string.
/// * [letterGrade]
/// * [points]
/// * [remarks]
/// * [enteredBy]
/// * [enteredAt]
/// * [verifiedBy]
/// * [verifiedAt]
/// * [createdAt]
/// * [updatedAt]
/// * [deletedAt] - Always null: the query excludes soft-deleted grades.
/// * [withdrawnAt] - Always null: withdrawn grades are soft-deleted and the query excludes them.
/// * [subjects]
/// * [assessments]
@BuiltValue()
abstract class StudentGradeDetailedDto
    implements Built<StudentGradeDetailedDto, StudentGradeDetailedDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'subject_id')
  String get subjectId;

  @BuiltValueField(wireName: r'assessment_id')
  String get assessmentId;

  @BuiltValueField(wireName: r'class_section_id')
  String get classSectionId;

  /// FR-016: the school leaf inherited from the grade row’s owning class; null for an unresolved legacy row.
  @BuiltValueField(wireName: r'organization_id')
  String? get organizationId;

  @BuiltValueField(wireName: r'term_id')
  String get termId;

  /// Decimal(6,2) serialized as a JSON string.
  @BuiltValueField(wireName: r'marks_obtained')
  String get marksObtained;

  @BuiltValueField(wireName: r'max_marks')
  num get maxMarks;

  /// FR-006 exact maximum: Decimal(12,4) serialized as a JSON string; null when no exact maximum was recorded.
  @BuiltValueField(wireName: r'max_marks_exact')
  String? get maxMarksExact;

  /// Decimal(5,2) serialized as a JSON string.
  @BuiltValueField(wireName: r'percentage')
  String? get percentage;

  @BuiltValueField(wireName: r'letter_grade')
  String? get letterGrade;

  @BuiltValueField(wireName: r'points')
  num? get points;

  @BuiltValueField(wireName: r'remarks')
  String? get remarks;

  @BuiltValueField(wireName: r'entered_by')
  String get enteredBy;

  @BuiltValueField(wireName: r'entered_at')
  DateTime get enteredAt;

  @BuiltValueField(wireName: r'verified_by')
  String? get verifiedBy;

  @BuiltValueField(wireName: r'verified_at')
  DateTime? get verifiedAt;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime get updatedAt;

  /// Always null: the query excludes soft-deleted grades.
  @BuiltValueField(wireName: r'deleted_at')
  DateTime? get deletedAt;

  /// Always null: withdrawn grades are soft-deleted and the query excludes them.
  @BuiltValueField(wireName: r'withdrawn_at')
  DateTime? get withdrawnAt;

  @BuiltValueField(wireName: r'subjects')
  StudentGradeSubjectDto get subjects;

  @BuiltValueField(wireName: r'assessments')
  StudentGradeAssessmentDto get assessments;

  StudentGradeDetailedDto._();

  factory StudentGradeDetailedDto([
    void updates(StudentGradeDetailedDtoBuilder b),
  ]) = _$StudentGradeDetailedDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StudentGradeDetailedDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StudentGradeDetailedDto> get serializer =>
      _$StudentGradeDetailedDtoSerializer();
}

class _$StudentGradeDetailedDtoSerializer
    implements PrimitiveSerializer<StudentGradeDetailedDto> {
  @override
  final Iterable<Type> types = const [
    StudentGradeDetailedDto,
    _$StudentGradeDetailedDto,
  ];

  @override
  final String wireName = r'StudentGradeDetailedDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StudentGradeDetailedDto object, {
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
    yield r'subject_id';
    yield serializers.serialize(
      object.subjectId,
      specifiedType: const FullType(String),
    );
    yield r'assessment_id';
    yield serializers.serialize(
      object.assessmentId,
      specifiedType: const FullType(String),
    );
    yield r'class_section_id';
    yield serializers.serialize(
      object.classSectionId,
      specifiedType: const FullType(String),
    );
    if (object.organizationId != null) {
      yield r'organization_id';
      yield serializers.serialize(
        object.organizationId,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'term_id';
    yield serializers.serialize(
      object.termId,
      specifiedType: const FullType(String),
    );
    yield r'marks_obtained';
    yield serializers.serialize(
      object.marksObtained,
      specifiedType: const FullType(String),
    );
    yield r'max_marks';
    yield serializers.serialize(
      object.maxMarks,
      specifiedType: const FullType(num),
    );
    if (object.maxMarksExact != null) {
      yield r'max_marks_exact';
      yield serializers.serialize(
        object.maxMarksExact,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.percentage != null) {
      yield r'percentage';
      yield serializers.serialize(
        object.percentage,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.letterGrade != null) {
      yield r'letter_grade';
      yield serializers.serialize(
        object.letterGrade,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.points != null) {
      yield r'points';
      yield serializers.serialize(
        object.points,
        specifiedType: const FullType.nullable(num),
      );
    }
    if (object.remarks != null) {
      yield r'remarks';
      yield serializers.serialize(
        object.remarks,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'entered_by';
    yield serializers.serialize(
      object.enteredBy,
      specifiedType: const FullType(String),
    );
    yield r'entered_at';
    yield serializers.serialize(
      object.enteredAt,
      specifiedType: const FullType(DateTime),
    );
    if (object.verifiedBy != null) {
      yield r'verified_by';
      yield serializers.serialize(
        object.verifiedBy,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.verifiedAt != null) {
      yield r'verified_at';
      yield serializers.serialize(
        object.verifiedAt,
        specifiedType: const FullType.nullable(DateTime),
      );
    }
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'updated_at';
    yield serializers.serialize(
      object.updatedAt,
      specifiedType: const FullType(DateTime),
    );
    if (object.deletedAt != null) {
      yield r'deleted_at';
      yield serializers.serialize(
        object.deletedAt,
        specifiedType: const FullType.nullable(DateTime),
      );
    }
    if (object.withdrawnAt != null) {
      yield r'withdrawn_at';
      yield serializers.serialize(
        object.withdrawnAt,
        specifiedType: const FullType.nullable(DateTime),
      );
    }
    yield r'subjects';
    yield serializers.serialize(
      object.subjects,
      specifiedType: const FullType(StudentGradeSubjectDto),
    );
    yield r'assessments';
    yield serializers.serialize(
      object.assessments,
      specifiedType: const FullType(StudentGradeAssessmentDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StudentGradeDetailedDto object, {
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
    required StudentGradeDetailedDtoBuilder result,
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
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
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
        case r'subject_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.subjectId = valueDes;
          break;
        case r'assessment_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assessmentId = valueDes;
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.organizationId = valueDes;
          break;
        case r'term_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.termId = valueDes;
          break;
        case r'marks_obtained':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.marksObtained = valueDes;
          break;
        case r'max_marks':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.maxMarks = valueDes;
          break;
        case r'max_marks_exact':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.maxMarksExact = valueDes;
          break;
        case r'percentage':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.percentage = valueDes;
          break;
        case r'letter_grade':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.letterGrade = valueDes;
          break;
        case r'points':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.points = valueDes;
          break;
        case r'remarks':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.remarks = valueDes;
          break;
        case r'entered_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.enteredBy = valueDes;
          break;
        case r'entered_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.enteredAt = valueDes;
          break;
        case r'verified_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.verifiedBy = valueDes;
          break;
        case r'verified_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.verifiedAt = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        case r'updated_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.updatedAt = valueDes;
          break;
        case r'deleted_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.deletedAt = valueDes;
          break;
        case r'withdrawn_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.withdrawnAt = valueDes;
          break;
        case r'subjects':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(StudentGradeSubjectDto),
                  )
                  as StudentGradeSubjectDto;
          result.subjects.replace(valueDes);
          break;
        case r'assessments':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(StudentGradeAssessmentDto),
                  )
                  as StudentGradeAssessmentDto;
          result.assessments.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StudentGradeDetailedDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StudentGradeDetailedDtoBuilder();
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
