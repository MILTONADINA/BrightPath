//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'grade_submission_dto.g.dart';

/// GradeSubmissionDto
///
/// Properties:
/// * [score] - Points awarded for the submission.
/// * [grade] - Optional letter/grade label.
/// * [feedback] - Feedback shown to the student.
/// * [returnToStudent] - When true, immediately returns the graded work to the student.
@BuiltValue()
abstract class GradeSubmissionDto
    implements Built<GradeSubmissionDto, GradeSubmissionDtoBuilder> {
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

  GradeSubmissionDto._();

  factory GradeSubmissionDto([void updates(GradeSubmissionDtoBuilder b)]) =
      _$GradeSubmissionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GradeSubmissionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GradeSubmissionDto> get serializer =>
      _$GradeSubmissionDtoSerializer();
}

class _$GradeSubmissionDtoSerializer
    implements PrimitiveSerializer<GradeSubmissionDto> {
  @override
  final Iterable<Type> types = const [GradeSubmissionDto, _$GradeSubmissionDto];

  @override
  final String wireName = r'GradeSubmissionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GradeSubmissionDto object, {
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
  }

  @override
  Object serialize(
    Serializers serializers,
    GradeSubmissionDto object, {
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
    required GradeSubmissionDtoBuilder result,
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  GradeSubmissionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GradeSubmissionDtoBuilder();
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
