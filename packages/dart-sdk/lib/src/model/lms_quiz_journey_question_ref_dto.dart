//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_quiz_journey_question_ref_dto.g.dart';

/// LmsQuizJourneyQuestionRefDto
///
/// Properties:
/// * [questionId]
/// * [questionVersionId]
/// * [position]
@BuiltValue()
abstract class LmsQuizJourneyQuestionRefDto
    implements
        Built<
          LmsQuizJourneyQuestionRefDto,
          LmsQuizJourneyQuestionRefDtoBuilder
        > {
  @BuiltValueField(wireName: r'question_id')
  String get questionId;

  @BuiltValueField(wireName: r'question_version_id')
  String get questionVersionId;

  @BuiltValueField(wireName: r'position')
  num get position;

  LmsQuizJourneyQuestionRefDto._();

  factory LmsQuizJourneyQuestionRefDto([
    void updates(LmsQuizJourneyQuestionRefDtoBuilder b),
  ]) = _$LmsQuizJourneyQuestionRefDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsQuizJourneyQuestionRefDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsQuizJourneyQuestionRefDto> get serializer =>
      _$LmsQuizJourneyQuestionRefDtoSerializer();
}

class _$LmsQuizJourneyQuestionRefDtoSerializer
    implements PrimitiveSerializer<LmsQuizJourneyQuestionRefDto> {
  @override
  final Iterable<Type> types = const [
    LmsQuizJourneyQuestionRefDto,
    _$LmsQuizJourneyQuestionRefDto,
  ];

  @override
  final String wireName = r'LmsQuizJourneyQuestionRefDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsQuizJourneyQuestionRefDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'question_id';
    yield serializers.serialize(
      object.questionId,
      specifiedType: const FullType(String),
    );
    yield r'question_version_id';
    yield serializers.serialize(
      object.questionVersionId,
      specifiedType: const FullType(String),
    );
    yield r'position';
    yield serializers.serialize(
      object.position,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsQuizJourneyQuestionRefDto object, {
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
    required LmsQuizJourneyQuestionRefDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'question_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.questionId = valueDes;
          break;
        case r'question_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.questionVersionId = valueDes;
          break;
        case r'position':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.position = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsQuizJourneyQuestionRefDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsQuizJourneyQuestionRefDtoBuilder();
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
