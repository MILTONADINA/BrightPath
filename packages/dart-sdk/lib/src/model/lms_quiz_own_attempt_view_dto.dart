//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/lms_quiz_own_attempt_record_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/lms_quiz_own_attempt_question_dto.dart';
import 'package:brightpath_api/src/model/lms_quiz_own_attempt_answer_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_quiz_own_attempt_view_dto.g.dart';

/// LmsQuizOwnAttemptViewDto
///
/// Properties:
/// * [attempt]
/// * [versionNo]
/// * [deadlinePassed]
/// * [questions]
/// * [answers]
@BuiltValue()
abstract class LmsQuizOwnAttemptViewDto
    implements
        Built<LmsQuizOwnAttemptViewDto, LmsQuizOwnAttemptViewDtoBuilder> {
  @BuiltValueField(wireName: r'attempt')
  LmsQuizOwnAttemptRecordDto get attempt;

  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  @BuiltValueField(wireName: r'deadline_passed')
  bool get deadlinePassed;

  @BuiltValueField(wireName: r'questions')
  BuiltList<LmsQuizOwnAttemptQuestionDto> get questions;

  @BuiltValueField(wireName: r'answers')
  BuiltList<LmsQuizOwnAttemptAnswerDto> get answers;

  LmsQuizOwnAttemptViewDto._();

  factory LmsQuizOwnAttemptViewDto([
    void updates(LmsQuizOwnAttemptViewDtoBuilder b),
  ]) = _$LmsQuizOwnAttemptViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsQuizOwnAttemptViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsQuizOwnAttemptViewDto> get serializer =>
      _$LmsQuizOwnAttemptViewDtoSerializer();
}

class _$LmsQuizOwnAttemptViewDtoSerializer
    implements PrimitiveSerializer<LmsQuizOwnAttemptViewDto> {
  @override
  final Iterable<Type> types = const [
    LmsQuizOwnAttemptViewDto,
    _$LmsQuizOwnAttemptViewDto,
  ];

  @override
  final String wireName = r'LmsQuizOwnAttemptViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsQuizOwnAttemptViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'attempt';
    yield serializers.serialize(
      object.attempt,
      specifiedType: const FullType(LmsQuizOwnAttemptRecordDto),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
    );
    yield r'deadline_passed';
    yield serializers.serialize(
      object.deadlinePassed,
      specifiedType: const FullType(bool),
    );
    yield r'questions';
    yield serializers.serialize(
      object.questions,
      specifiedType: const FullType(BuiltList, [
        FullType(LmsQuizOwnAttemptQuestionDto),
      ]),
    );
    yield r'answers';
    yield serializers.serialize(
      object.answers,
      specifiedType: const FullType(BuiltList, [
        FullType(LmsQuizOwnAttemptAnswerDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsQuizOwnAttemptViewDto object, {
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
    required LmsQuizOwnAttemptViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'attempt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(LmsQuizOwnAttemptRecordDto),
                  )
                  as LmsQuizOwnAttemptRecordDto;
          result.attempt.replace(valueDes);
          break;
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.versionNo = valueDes;
          break;
        case r'deadline_passed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.deadlinePassed = valueDes;
          break;
        case r'questions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(LmsQuizOwnAttemptQuestionDto),
                    ]),
                  )
                  as BuiltList<LmsQuizOwnAttemptQuestionDto>;
          result.questions.replace(valueDes);
          break;
        case r'answers':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(LmsQuizOwnAttemptAnswerDto),
                    ]),
                  )
                  as BuiltList<LmsQuizOwnAttemptAnswerDto>;
          result.answers.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsQuizOwnAttemptViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsQuizOwnAttemptViewDtoBuilder();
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
