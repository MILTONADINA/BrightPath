//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_quiz_journey_answer_ack_dto.g.dart';

/// LmsQuizJourneyAnswerAckDto
///
/// Properties:
/// * [attemptId]
/// * [sequence]
/// * [outcome]
/// * [serverNow]
/// * [deadlineAt]
/// * [remainingMs]
@BuiltValue()
abstract class LmsQuizJourneyAnswerAckDto
    implements
        Built<LmsQuizJourneyAnswerAckDto, LmsQuizJourneyAnswerAckDtoBuilder> {
  @BuiltValueField(wireName: r'attempt_id')
  String get attemptId;

  @BuiltValueField(wireName: r'sequence')
  num get sequence;

  @BuiltValueField(wireName: r'outcome')
  LmsQuizJourneyAnswerAckDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  saved,  replayed,  };

  @BuiltValueField(wireName: r'server_now')
  String get serverNow;

  @BuiltValueField(wireName: r'deadline_at')
  String get deadlineAt;

  @BuiltValueField(wireName: r'remaining_ms')
  num get remainingMs;

  LmsQuizJourneyAnswerAckDto._();

  factory LmsQuizJourneyAnswerAckDto([
    void updates(LmsQuizJourneyAnswerAckDtoBuilder b),
  ]) = _$LmsQuizJourneyAnswerAckDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsQuizJourneyAnswerAckDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsQuizJourneyAnswerAckDto> get serializer =>
      _$LmsQuizJourneyAnswerAckDtoSerializer();
}

class _$LmsQuizJourneyAnswerAckDtoSerializer
    implements PrimitiveSerializer<LmsQuizJourneyAnswerAckDto> {
  @override
  final Iterable<Type> types = const [
    LmsQuizJourneyAnswerAckDto,
    _$LmsQuizJourneyAnswerAckDto,
  ];

  @override
  final String wireName = r'LmsQuizJourneyAnswerAckDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsQuizJourneyAnswerAckDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'attempt_id';
    yield serializers.serialize(
      object.attemptId,
      specifiedType: const FullType(String),
    );
    yield r'sequence';
    yield serializers.serialize(
      object.sequence,
      specifiedType: const FullType(num),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(LmsQuizJourneyAnswerAckDtoOutcomeEnum),
    );
    yield r'server_now';
    yield serializers.serialize(
      object.serverNow,
      specifiedType: const FullType(String),
    );
    yield r'deadline_at';
    yield serializers.serialize(
      object.deadlineAt,
      specifiedType: const FullType(String),
    );
    yield r'remaining_ms';
    yield serializers.serialize(
      object.remainingMs,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsQuizJourneyAnswerAckDto object, {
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
    required LmsQuizJourneyAnswerAckDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'attempt_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.attemptId = valueDes;
          break;
        case r'sequence':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.sequence = valueDes;
          break;
        case r'outcome':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
              LmsQuizJourneyAnswerAckDtoOutcomeEnum,
            ),
          ) as LmsQuizJourneyAnswerAckDtoOutcomeEnum;
          result.outcome = valueDes;
          break;
        case r'server_now':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.serverNow = valueDes;
          break;
        case r'deadline_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.deadlineAt = valueDes;
          break;
        case r'remaining_ms':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.remainingMs = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsQuizJourneyAnswerAckDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsQuizJourneyAnswerAckDtoBuilder();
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

class LmsQuizJourneyAnswerAckDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'saved')
  static const LmsQuizJourneyAnswerAckDtoOutcomeEnum saved =
      _$lmsQuizJourneyAnswerAckDtoOutcomeEnum_saved;
  @BuiltValueEnumConst(wireName: r'replayed')
  static const LmsQuizJourneyAnswerAckDtoOutcomeEnum replayed =
      _$lmsQuizJourneyAnswerAckDtoOutcomeEnum_replayed;

  static Serializer<LmsQuizJourneyAnswerAckDtoOutcomeEnum> get serializer =>
      _$lmsQuizJourneyAnswerAckDtoOutcomeEnumSerializer;

  const LmsQuizJourneyAnswerAckDtoOutcomeEnum._(String name) : super(name);

  static BuiltSet<LmsQuizJourneyAnswerAckDtoOutcomeEnum> get values =>
      _$lmsQuizJourneyAnswerAckDtoOutcomeEnumValues;
  static LmsQuizJourneyAnswerAckDtoOutcomeEnum valueOf(String name) =>
      _$lmsQuizJourneyAnswerAckDtoOutcomeEnumValueOf(name);
}
