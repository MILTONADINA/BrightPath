//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_quiz_own_attempt_answer_dto.g.dart';

/// LmsQuizOwnAttemptAnswerDto
///
/// Properties:
/// * [questionId]
/// * [sequenceNo]
/// * [state]
/// * [response] - Response JSON
/// * [responseType]
@BuiltValue()
abstract class LmsQuizOwnAttemptAnswerDto
    implements
        Built<LmsQuizOwnAttemptAnswerDto, LmsQuizOwnAttemptAnswerDtoBuilder> {
  @BuiltValueField(wireName: r'question_id')
  String get questionId;

  @BuiltValueField(wireName: r'sequence_no')
  num get sequenceNo;

  @BuiltValueField(wireName: r'state')
  LmsQuizOwnAttemptAnswerDtoStateEnum get state;
  // enum stateEnum {  SAVED,  SUBMITTED,  };

  /// Response JSON
  @BuiltValueField(wireName: r'response')
  JsonObject get response;

  @BuiltValueField(wireName: r'response_type')
  String get responseType;

  LmsQuizOwnAttemptAnswerDto._();

  factory LmsQuizOwnAttemptAnswerDto([
    void updates(LmsQuizOwnAttemptAnswerDtoBuilder b),
  ]) = _$LmsQuizOwnAttemptAnswerDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsQuizOwnAttemptAnswerDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsQuizOwnAttemptAnswerDto> get serializer =>
      _$LmsQuizOwnAttemptAnswerDtoSerializer();
}

class _$LmsQuizOwnAttemptAnswerDtoSerializer
    implements PrimitiveSerializer<LmsQuizOwnAttemptAnswerDto> {
  @override
  final Iterable<Type> types = const [
    LmsQuizOwnAttemptAnswerDto,
    _$LmsQuizOwnAttemptAnswerDto,
  ];

  @override
  final String wireName = r'LmsQuizOwnAttemptAnswerDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsQuizOwnAttemptAnswerDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'question_id';
    yield serializers.serialize(
      object.questionId,
      specifiedType: const FullType(String),
    );
    yield r'sequence_no';
    yield serializers.serialize(
      object.sequenceNo,
      specifiedType: const FullType(num),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(LmsQuizOwnAttemptAnswerDtoStateEnum),
    );
    yield r'response';
    yield serializers.serialize(
      object.response,
      specifiedType: const FullType(JsonObject),
    );
    yield r'response_type';
    yield serializers.serialize(
      object.responseType,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsQuizOwnAttemptAnswerDto object, {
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
    required LmsQuizOwnAttemptAnswerDtoBuilder result,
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
        case r'sequence_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.sequenceNo = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsQuizOwnAttemptAnswerDtoStateEnum,
                    ),
                  )
                  as LmsQuizOwnAttemptAnswerDtoStateEnum;
          result.state = valueDes;
          break;
        case r'response':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
          result.response = valueDes;
          break;
        case r'response_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.responseType = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsQuizOwnAttemptAnswerDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsQuizOwnAttemptAnswerDtoBuilder();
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

class LmsQuizOwnAttemptAnswerDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SAVED')
  static const LmsQuizOwnAttemptAnswerDtoStateEnum SAVED =
      _$lmsQuizOwnAttemptAnswerDtoStateEnum_SAVED;
  @BuiltValueEnumConst(wireName: r'SUBMITTED')
  static const LmsQuizOwnAttemptAnswerDtoStateEnum SUBMITTED =
      _$lmsQuizOwnAttemptAnswerDtoStateEnum_SUBMITTED;

  static Serializer<LmsQuizOwnAttemptAnswerDtoStateEnum> get serializer =>
      _$lmsQuizOwnAttemptAnswerDtoStateEnumSerializer;

  const LmsQuizOwnAttemptAnswerDtoStateEnum._(String name) : super(name);

  static BuiltSet<LmsQuizOwnAttemptAnswerDtoStateEnum> get values =>
      _$lmsQuizOwnAttemptAnswerDtoStateEnumValues;
  static LmsQuizOwnAttemptAnswerDtoStateEnum valueOf(String name) =>
      _$lmsQuizOwnAttemptAnswerDtoStateEnumValueOf(name);
}
