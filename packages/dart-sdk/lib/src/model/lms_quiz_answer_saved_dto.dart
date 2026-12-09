//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_quiz_answer_saved_dto.g.dart';

/// LmsQuizAnswerSavedDto
///
/// Properties:
/// * [attemptId]
/// * [questionId]
/// * [questionVersion]
/// * [sequenceNo]
/// * [state]
/// * [savedAt]
@BuiltValue()
abstract class LmsQuizAnswerSavedDto
    implements Built<LmsQuizAnswerSavedDto, LmsQuizAnswerSavedDtoBuilder> {
  @BuiltValueField(wireName: r'attempt_id')
  String get attemptId;

  @BuiltValueField(wireName: r'question_id')
  String get questionId;

  @BuiltValueField(wireName: r'question_version')
  num get questionVersion;

  @BuiltValueField(wireName: r'sequence_no')
  num get sequenceNo;

  @BuiltValueField(wireName: r'state')
  LmsQuizAnswerSavedDtoStateEnum get state;
  // enum stateEnum {  SAVED,  SUBMITTED,  };

  @BuiltValueField(wireName: r'saved_at')
  DateTime get savedAt;

  LmsQuizAnswerSavedDto._();

  factory LmsQuizAnswerSavedDto([
    void updates(LmsQuizAnswerSavedDtoBuilder b),
  ]) = _$LmsQuizAnswerSavedDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsQuizAnswerSavedDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsQuizAnswerSavedDto> get serializer =>
      _$LmsQuizAnswerSavedDtoSerializer();
}

class _$LmsQuizAnswerSavedDtoSerializer
    implements PrimitiveSerializer<LmsQuizAnswerSavedDto> {
  @override
  final Iterable<Type> types = const [
    LmsQuizAnswerSavedDto,
    _$LmsQuizAnswerSavedDto,
  ];

  @override
  final String wireName = r'LmsQuizAnswerSavedDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsQuizAnswerSavedDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'attempt_id';
    yield serializers.serialize(
      object.attemptId,
      specifiedType: const FullType(String),
    );
    yield r'question_id';
    yield serializers.serialize(
      object.questionId,
      specifiedType: const FullType(String),
    );
    yield r'question_version';
    yield serializers.serialize(
      object.questionVersion,
      specifiedType: const FullType(num),
    );
    yield r'sequence_no';
    yield serializers.serialize(
      object.sequenceNo,
      specifiedType: const FullType(num),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(LmsQuizAnswerSavedDtoStateEnum),
    );
    yield r'saved_at';
    yield serializers.serialize(
      object.savedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsQuizAnswerSavedDto object, {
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
    required LmsQuizAnswerSavedDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'attempt_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.attemptId = valueDes;
          break;
        case r'question_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.questionId = valueDes;
          break;
        case r'question_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.questionVersion = valueDes;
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
                      LmsQuizAnswerSavedDtoStateEnum,
                    ),
                  )
                  as LmsQuizAnswerSavedDtoStateEnum;
          result.state = valueDes;
          break;
        case r'saved_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.savedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsQuizAnswerSavedDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsQuizAnswerSavedDtoBuilder();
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

class LmsQuizAnswerSavedDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SAVED')
  static const LmsQuizAnswerSavedDtoStateEnum SAVED =
      _$lmsQuizAnswerSavedDtoStateEnum_SAVED;
  @BuiltValueEnumConst(wireName: r'SUBMITTED')
  static const LmsQuizAnswerSavedDtoStateEnum SUBMITTED =
      _$lmsQuizAnswerSavedDtoStateEnum_SUBMITTED;

  static Serializer<LmsQuizAnswerSavedDtoStateEnum> get serializer =>
      _$lmsQuizAnswerSavedDtoStateEnumSerializer;

  const LmsQuizAnswerSavedDtoStateEnum._(String name) : super(name);

  static BuiltSet<LmsQuizAnswerSavedDtoStateEnum> get values =>
      _$lmsQuizAnswerSavedDtoStateEnumValues;
  static LmsQuizAnswerSavedDtoStateEnum valueOf(String name) =>
      _$lmsQuizAnswerSavedDtoStateEnumValueOf(name);
}
