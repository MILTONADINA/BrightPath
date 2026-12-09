//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_practical_score_dto.g.dart';

/// RecordPracticalScoreDto
///
/// Properties:
/// * [assessmentId] - Assessment identifier
/// * [studentId] - Student identifier
/// * [score] - Score achieved
/// * [feedback] - Feedback for the student
@BuiltValue()
abstract class RecordPracticalScoreDto
    implements Built<RecordPracticalScoreDto, RecordPracticalScoreDtoBuilder> {
  /// Assessment identifier
  @BuiltValueField(wireName: r'assessment_id')
  String get assessmentId;

  /// Student identifier
  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  /// Score achieved
  @BuiltValueField(wireName: r'score')
  num get score;

  /// Feedback for the student
  @BuiltValueField(wireName: r'feedback')
  String? get feedback;

  RecordPracticalScoreDto._();

  factory RecordPracticalScoreDto([
    void updates(RecordPracticalScoreDtoBuilder b),
  ]) = _$RecordPracticalScoreDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordPracticalScoreDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordPracticalScoreDto> get serializer =>
      _$RecordPracticalScoreDtoSerializer();
}

class _$RecordPracticalScoreDtoSerializer
    implements PrimitiveSerializer<RecordPracticalScoreDto> {
  @override
  final Iterable<Type> types = const [
    RecordPracticalScoreDto,
    _$RecordPracticalScoreDto,
  ];

  @override
  final String wireName = r'RecordPracticalScoreDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordPracticalScoreDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'assessment_id';
    yield serializers.serialize(
      object.assessmentId,
      specifiedType: const FullType(String),
    );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'score';
    yield serializers.serialize(
      object.score,
      specifiedType: const FullType(num),
    );
    if (object.feedback != null) {
      yield r'feedback';
      yield serializers.serialize(
        object.feedback,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordPracticalScoreDto object, {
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
    required RecordPracticalScoreDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'assessment_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assessmentId = valueDes;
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
        case r'score':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.score = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordPracticalScoreDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordPracticalScoreDtoBuilder();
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
