//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_assignment_journey_legacy_grade_dto.g.dart';

/// LmsAssignmentJourneyLegacyGradeDto
///
/// Properties:
/// * [score] - Points awarded for the submission.
/// * [grade] - Optional letter/grade label.
/// * [feedback] - Feedback shown to the student.
/// * [returnToStudent] - When true, immediately returns the graded work to the student.
/// * [intentId] - Stable client intent id; a retry reuses it
/// * [baseResultVersion] - Latest result version the grader saw (0 when none)
@BuiltValue()
abstract class LmsAssignmentJourneyLegacyGradeDto
    implements
        Built<
          LmsAssignmentJourneyLegacyGradeDto,
          LmsAssignmentJourneyLegacyGradeDtoBuilder
        > {
  /// Points awarded for the submission.
  @BuiltValueField(wireName: r'score')
  num get score;

  /// Optional letter/grade label.
  @BuiltValueField(wireName: r'grade')
  String? get grade;

  /// Feedback shown to the student.
  @BuiltValueField(wireName: r'feedback')
  String? get feedback;

  /// When true, immediately returns the graded work to the student.
  @BuiltValueField(wireName: r'return_to_student')
  bool? get returnToStudent;

  /// Stable client intent id; a retry reuses it
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Latest result version the grader saw (0 when none)
  @BuiltValueField(wireName: r'base_result_version')
  num get baseResultVersion;

  LmsAssignmentJourneyLegacyGradeDto._();

  factory LmsAssignmentJourneyLegacyGradeDto([
    void updates(LmsAssignmentJourneyLegacyGradeDtoBuilder b),
  ]) = _$LmsAssignmentJourneyLegacyGradeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsAssignmentJourneyLegacyGradeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsAssignmentJourneyLegacyGradeDto> get serializer =>
      _$LmsAssignmentJourneyLegacyGradeDtoSerializer();
}

class _$LmsAssignmentJourneyLegacyGradeDtoSerializer
    implements PrimitiveSerializer<LmsAssignmentJourneyLegacyGradeDto> {
  @override
  final Iterable<Type> types = const [
    LmsAssignmentJourneyLegacyGradeDto,
    _$LmsAssignmentJourneyLegacyGradeDto,
  ];

  @override
  final String wireName = r'LmsAssignmentJourneyLegacyGradeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsAssignmentJourneyLegacyGradeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'score';
    yield serializers.serialize(
      object.score,
      specifiedType: const FullType(num),
    );
    if (object.grade != null) {
      yield r'grade';
      yield serializers.serialize(
        object.grade,
        specifiedType: const FullType(String),
      );
    }
    if (object.feedback != null) {
      yield r'feedback';
      yield serializers.serialize(
        object.feedback,
        specifiedType: const FullType(String),
      );
    }
    if (object.returnToStudent != null) {
      yield r'return_to_student';
      yield serializers.serialize(
        object.returnToStudent,
        specifiedType: const FullType(bool),
      );
    }
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'base_result_version';
    yield serializers.serialize(
      object.baseResultVersion,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsAssignmentJourneyLegacyGradeDto object, {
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
    required LmsAssignmentJourneyLegacyGradeDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'score':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.score = valueDes;
          break;
        case r'grade':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.grade = valueDes;
          break;
        case r'feedback':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.feedback = valueDes;
          break;
        case r'return_to_student':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.returnToStudent = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'base_result_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseResultVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsAssignmentJourneyLegacyGradeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsAssignmentJourneyLegacyGradeDtoBuilder();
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
