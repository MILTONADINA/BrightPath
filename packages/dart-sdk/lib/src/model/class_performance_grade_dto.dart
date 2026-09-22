//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/class_performance_assessment_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'class_performance_grade_dto.g.dart';

/// ClassPerformanceGradeDto
///
/// Properties:
/// * [id]
/// * [percentage]
/// * [marksObtained]
/// * [maxMarks]
/// * [studentId]
/// * [assessmentId]
/// * [score]
/// * [assessments]
@BuiltValue()
abstract class ClassPerformanceGradeDto
    implements
        Built<ClassPerformanceGradeDto, ClassPerformanceGradeDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'percentage')
  String? get percentage;

  @BuiltValueField(wireName: r'marks_obtained')
  String get marksObtained;

  @BuiltValueField(wireName: r'max_marks')
  num get maxMarks;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'assessment_id')
  String get assessmentId;

  @BuiltValueField(wireName: r'score')
  num? get score;

  @BuiltValueField(wireName: r'assessments')
  ClassPerformanceAssessmentDto? get assessments;

  ClassPerformanceGradeDto._();

  factory ClassPerformanceGradeDto([
    void updates(ClassPerformanceGradeDtoBuilder b),
  ]) = _$ClassPerformanceGradeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ClassPerformanceGradeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ClassPerformanceGradeDto> get serializer =>
      _$ClassPerformanceGradeDtoSerializer();
}

class _$ClassPerformanceGradeDtoSerializer
    implements PrimitiveSerializer<ClassPerformanceGradeDto> {
  @override
  final Iterable<Type> types = const [
    ClassPerformanceGradeDto,
    _$ClassPerformanceGradeDto,
  ];

  @override
  final String wireName = r'ClassPerformanceGradeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ClassPerformanceGradeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'percentage';
    yield object.percentage == null
        ? null
        : serializers.serialize(
            object.percentage,
            specifiedType: const FullType.nullable(String),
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
    yield r'score';
    yield object.score == null
        ? null
        : serializers.serialize(
            object.score,
            specifiedType: const FullType.nullable(num),
          );
    yield r'assessments';
    yield object.assessments == null
        ? null
        : serializers.serialize(
            object.assessments,
            specifiedType: const FullType.nullable(
              ClassPerformanceAssessmentDto,
            ),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    ClassPerformanceGradeDto object, {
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
    required ClassPerformanceGradeDtoBuilder result,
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
        case r'score':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.score = valueDes;
          break;
        case r'assessments':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      ClassPerformanceAssessmentDto,
                    ),
                  )
                  as ClassPerformanceAssessmentDto?;
          if (valueDes == null) continue;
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
  ClassPerformanceGradeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ClassPerformanceGradeDtoBuilder();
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
