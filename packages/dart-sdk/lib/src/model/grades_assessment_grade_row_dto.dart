//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/grades_learner_summary_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'grades_assessment_grade_row_dto.g.dart';

/// GradesAssessmentGradeRowDto
///
/// Properties:
/// * [id]
/// * [studentId]
/// * [assessmentId]
/// * [marksObtained]
/// * [maxMarks]
/// * [percentage]
/// * [letterGrade]
/// * [points]
/// * [remarks]
/// * [students]
@BuiltValue()
abstract class GradesAssessmentGradeRowDto
    implements
        Built<GradesAssessmentGradeRowDto, GradesAssessmentGradeRowDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'assessment_id')
  String get assessmentId;

  @BuiltValueField(wireName: r'marks_obtained')
  String get marksObtained;

  @BuiltValueField(wireName: r'max_marks')
  num get maxMarks;

  @BuiltValueField(wireName: r'percentage')
  String? get percentage;

  @BuiltValueField(wireName: r'letter_grade')
  String? get letterGrade;

  @BuiltValueField(wireName: r'points')
  num? get points;

  @BuiltValueField(wireName: r'remarks')
  String? get remarks;

  @BuiltValueField(wireName: r'students')
  GradesLearnerSummaryDto get students;

  GradesAssessmentGradeRowDto._();

  factory GradesAssessmentGradeRowDto([
    void updates(GradesAssessmentGradeRowDtoBuilder b),
  ]) = _$GradesAssessmentGradeRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GradesAssessmentGradeRowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GradesAssessmentGradeRowDto> get serializer =>
      _$GradesAssessmentGradeRowDtoSerializer();
}

class _$GradesAssessmentGradeRowDtoSerializer
    implements PrimitiveSerializer<GradesAssessmentGradeRowDto> {
  @override
  final Iterable<Type> types = const [
    GradesAssessmentGradeRowDto,
    _$GradesAssessmentGradeRowDto,
  ];

  @override
  final String wireName = r'GradesAssessmentGradeRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GradesAssessmentGradeRowDto object, {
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
    yield r'assessment_id';
    yield serializers.serialize(
      object.assessmentId,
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
    yield r'percentage';
    yield object.percentage == null
        ? null
        : serializers.serialize(
            object.percentage,
            specifiedType: const FullType.nullable(String),
          );
    yield r'letter_grade';
    yield object.letterGrade == null
        ? null
        : serializers.serialize(
            object.letterGrade,
            specifiedType: const FullType.nullable(String),
          );
    yield r'points';
    yield object.points == null
        ? null
        : serializers.serialize(
            object.points,
            specifiedType: const FullType.nullable(num),
          );
    yield r'remarks';
    yield object.remarks == null
        ? null
        : serializers.serialize(
            object.remarks,
            specifiedType: const FullType.nullable(String),
          );
    yield r'students';
    yield serializers.serialize(
      object.students,
      specifiedType: const FullType(GradesLearnerSummaryDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    GradesAssessmentGradeRowDto object, {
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
    required GradesAssessmentGradeRowDtoBuilder result,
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
        case r'assessment_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assessmentId = valueDes;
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
        case r'students':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(GradesLearnerSummaryDto),
                  )
                  as GradesLearnerSummaryDto;
          result.students.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  GradesAssessmentGradeRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GradesAssessmentGradeRowDtoBuilder();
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
