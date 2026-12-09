//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_quiz_own_attempt_question_dto.g.dart';

/// LmsQuizOwnAttemptQuestionDto
///
/// Properties:
/// * [id]
/// * [questionType]
/// * [versionNo]
/// * [prompt]
/// * [points] - Exact decimal string
/// * [payload] - Type-specific JSON payload
/// * [accessibility] - Accessibility JSON
/// * [explanation] - Present only once disclosure opens
@BuiltValue()
abstract class LmsQuizOwnAttemptQuestionDto
    implements
        Built<
          LmsQuizOwnAttemptQuestionDto,
          LmsQuizOwnAttemptQuestionDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'question_type')
  String get questionType;

  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  @BuiltValueField(wireName: r'prompt')
  String get prompt;

  /// Exact decimal string
  @BuiltValueField(wireName: r'points')
  String get points;

  /// Type-specific JSON payload
  @BuiltValueField(wireName: r'payload')
  JsonObject get payload;

  /// Accessibility JSON
  @BuiltValueField(wireName: r'accessibility')
  JsonObject get accessibility;

  /// Present only once disclosure opens
  @BuiltValueField(wireName: r'explanation')
  String? get explanation;

  LmsQuizOwnAttemptQuestionDto._();

  factory LmsQuizOwnAttemptQuestionDto([
    void updates(LmsQuizOwnAttemptQuestionDtoBuilder b),
  ]) = _$LmsQuizOwnAttemptQuestionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsQuizOwnAttemptQuestionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsQuizOwnAttemptQuestionDto> get serializer =>
      _$LmsQuizOwnAttemptQuestionDtoSerializer();
}

class _$LmsQuizOwnAttemptQuestionDtoSerializer
    implements PrimitiveSerializer<LmsQuizOwnAttemptQuestionDto> {
  @override
  final Iterable<Type> types = const [
    LmsQuizOwnAttemptQuestionDto,
    _$LmsQuizOwnAttemptQuestionDto,
  ];

  @override
  final String wireName = r'LmsQuizOwnAttemptQuestionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsQuizOwnAttemptQuestionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'question_type';
    yield serializers.serialize(
      object.questionType,
      specifiedType: const FullType(String),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
    );
    yield r'prompt';
    yield serializers.serialize(
      object.prompt,
      specifiedType: const FullType(String),
    );
    yield r'points';
    yield serializers.serialize(
      object.points,
      specifiedType: const FullType(String),
    );
    yield r'payload';
    yield serializers.serialize(
      object.payload,
      specifiedType: const FullType(JsonObject),
    );
    yield r'accessibility';
    yield serializers.serialize(
      object.accessibility,
      specifiedType: const FullType(JsonObject),
    );
    if (object.explanation != null) {
      yield r'explanation';
      yield serializers.serialize(
        object.explanation,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsQuizOwnAttemptQuestionDto object, {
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
    required LmsQuizOwnAttemptQuestionDtoBuilder result,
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
        case r'question_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.questionType = valueDes;
          break;
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.versionNo = valueDes;
          break;
        case r'prompt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.prompt = valueDes;
          break;
        case r'points':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.points = valueDes;
          break;
        case r'payload':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
          result.payload = valueDes;
          break;
        case r'accessibility':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
          result.accessibility = valueDes;
          break;
        case r'explanation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.explanation = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsQuizOwnAttemptQuestionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsQuizOwnAttemptQuestionDtoBuilder();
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
