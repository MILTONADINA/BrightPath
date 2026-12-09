//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_career_assessment_dto.g.dart';

/// CreateCareerAssessmentDto
///
/// Properties:
/// * [studentId] - Student identifier
/// * [assessmentType] - Type of career assessment
/// * [results] - Assessment results
/// * [recommendations] - Recommendations based on assessment
/// * [counselorNotes] - Counselor session notes
/// * [recommendedCareers] - Recommended career paths for the student
/// * [assessmentDate] - Assessment date in ISO 8601 format
@BuiltValue()
abstract class CreateCareerAssessmentDto
    implements
        Built<CreateCareerAssessmentDto, CreateCareerAssessmentDtoBuilder> {
  /// Student identifier
  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  /// Type of career assessment
  @BuiltValueField(wireName: r'assessment_type')
  String get assessmentType;

  /// Assessment results
  @BuiltValueField(wireName: r'results')
  String? get results;

  /// Recommendations based on assessment
  @BuiltValueField(wireName: r'recommendations')
  String? get recommendations;

  /// Counselor session notes
  @BuiltValueField(wireName: r'counselor_notes')
  String? get counselorNotes;

  /// Recommended career paths for the student
  @BuiltValueField(wireName: r'recommended_careers')
  BuiltList<String>? get recommendedCareers;

  /// Assessment date in ISO 8601 format
  @BuiltValueField(wireName: r'assessment_date')
  String? get assessmentDate;

  CreateCareerAssessmentDto._();

  factory CreateCareerAssessmentDto([
    void updates(CreateCareerAssessmentDtoBuilder b),
  ]) = _$CreateCareerAssessmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateCareerAssessmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateCareerAssessmentDto> get serializer =>
      _$CreateCareerAssessmentDtoSerializer();
}

class _$CreateCareerAssessmentDtoSerializer
    implements PrimitiveSerializer<CreateCareerAssessmentDto> {
  @override
  final Iterable<Type> types = const [
    CreateCareerAssessmentDto,
    _$CreateCareerAssessmentDto,
  ];

  @override
  final String wireName = r'CreateCareerAssessmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateCareerAssessmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'assessment_type';
    yield serializers.serialize(
      object.assessmentType,
      specifiedType: const FullType(String),
    );
    if (object.results != null) {
      yield r'results';
      yield serializers.serialize(
        object.results,
        specifiedType: const FullType(String),
      );
    }
    if (object.recommendations != null) {
      yield r'recommendations';
      yield serializers.serialize(
        object.recommendations,
        specifiedType: const FullType(String),
      );
    }
    if (object.counselorNotes != null) {
      yield r'counselor_notes';
      yield serializers.serialize(
        object.counselorNotes,
        specifiedType: const FullType(String),
      );
    }
    if (object.recommendedCareers != null) {
      yield r'recommended_careers';
      yield serializers.serialize(
        object.recommendedCareers,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    if (object.assessmentDate != null) {
      yield r'assessment_date';
      yield serializers.serialize(
        object.assessmentDate,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateCareerAssessmentDto object, {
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
    required CreateCareerAssessmentDtoBuilder result,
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
        case r'assessment_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assessmentType = valueDes;
          break;
        case r'results':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.results = valueDes;
          break;
        case r'recommendations':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recommendations = valueDes;
          break;
        case r'counselor_notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.counselorNotes = valueDes;
          break;
        case r'recommended_careers':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.recommendedCareers.replace(valueDes);
          break;
        case r'assessment_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assessmentDate = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateCareerAssessmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateCareerAssessmentDtoBuilder();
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
