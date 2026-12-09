//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/lms_quiz_journey_question_ref_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_quiz_journey_attempt_dto.g.dart';

/// LmsQuizJourneyAttemptDto
///
/// Properties:
/// * [attemptId]
/// * [publicationId]
/// * [attemptNo]
/// * [status]
/// * [serverNow]
/// * [serverStartedAt]
/// * [deadlineAt]
/// * [remainingMs] - Seed for the monotonic client countdown
/// * [lastSequence] - Highest acknowledged save sequence
/// * [finalAt]
/// * [resultsAvailable] - Always false until the result policy opens
/// * [questions]
@BuiltValue()
abstract class LmsQuizJourneyAttemptDto
    implements
        Built<LmsQuizJourneyAttemptDto, LmsQuizJourneyAttemptDtoBuilder> {
  @BuiltValueField(wireName: r'attempt_id')
  String get attemptId;

  @BuiltValueField(wireName: r'publication_id')
  String get publicationId;

  @BuiltValueField(wireName: r'attempt_no')
  num get attemptNo;

  @BuiltValueField(wireName: r'status')
  LmsQuizJourneyAttemptDtoStatusEnum get status;
  // enum statusEnum {  in_progress,  submitted,  auto_submitted,  expired,  invalidated,  };

  @BuiltValueField(wireName: r'server_now')
  String get serverNow;

  @BuiltValueField(wireName: r'server_started_at')
  String get serverStartedAt;

  @BuiltValueField(wireName: r'deadline_at')
  String get deadlineAt;

  /// Seed for the monotonic client countdown
  @BuiltValueField(wireName: r'remaining_ms')
  num get remainingMs;

  /// Highest acknowledged save sequence
  @BuiltValueField(wireName: r'last_sequence')
  num get lastSequence;

  @BuiltValueField(wireName: r'final_at')
  String? get finalAt;

  /// Always false until the result policy opens
  @BuiltValueField(wireName: r'results_available')
  bool get resultsAvailable;

  @BuiltValueField(wireName: r'questions')
  BuiltList<LmsQuizJourneyQuestionRefDto>? get questions;

  LmsQuizJourneyAttemptDto._();

  factory LmsQuizJourneyAttemptDto([
    void updates(LmsQuizJourneyAttemptDtoBuilder b),
  ]) = _$LmsQuizJourneyAttemptDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsQuizJourneyAttemptDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsQuizJourneyAttemptDto> get serializer =>
      _$LmsQuizJourneyAttemptDtoSerializer();
}

class _$LmsQuizJourneyAttemptDtoSerializer
    implements PrimitiveSerializer<LmsQuizJourneyAttemptDto> {
  @override
  final Iterable<Type> types = const [
    LmsQuizJourneyAttemptDto,
    _$LmsQuizJourneyAttemptDto,
  ];

  @override
  final String wireName = r'LmsQuizJourneyAttemptDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsQuizJourneyAttemptDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'attempt_id';
    yield serializers.serialize(
      object.attemptId,
      specifiedType: const FullType(String),
    );
    yield r'publication_id';
    yield serializers.serialize(
      object.publicationId,
      specifiedType: const FullType(String),
    );
    yield r'attempt_no';
    yield serializers.serialize(
      object.attemptNo,
      specifiedType: const FullType(num),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(LmsQuizJourneyAttemptDtoStatusEnum),
    );
    yield r'server_now';
    yield serializers.serialize(
      object.serverNow,
      specifiedType: const FullType(String),
    );
    yield r'server_started_at';
    yield serializers.serialize(
      object.serverStartedAt,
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
    yield r'last_sequence';
    yield serializers.serialize(
      object.lastSequence,
      specifiedType: const FullType(num),
    );
    if (object.finalAt != null) {
      yield r'final_at';
      yield serializers.serialize(
        object.finalAt,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'results_available';
    yield serializers.serialize(
      object.resultsAvailable,
      specifiedType: const FullType(bool),
    );
    if (object.questions != null) {
      yield r'questions';
      yield serializers.serialize(
        object.questions,
        specifiedType: const FullType(BuiltList, [
          FullType(LmsQuizJourneyQuestionRefDto),
        ]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsQuizJourneyAttemptDto object, {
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
    required LmsQuizJourneyAttemptDtoBuilder result,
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
        case r'publication_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.publicationId = valueDes;
          break;
        case r'attempt_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.attemptNo = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsQuizJourneyAttemptDtoStatusEnum,
                    ),
                  )
                  as LmsQuizJourneyAttemptDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'server_now':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.serverNow = valueDes;
          break;
        case r'server_started_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.serverStartedAt = valueDes;
          break;
        case r'deadline_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.deadlineAt = valueDes;
          break;
        case r'remaining_ms':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.remainingMs = valueDes;
          break;
        case r'last_sequence':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.lastSequence = valueDes;
          break;
        case r'final_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.finalAt = valueDes;
          break;
        case r'results_available':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.resultsAvailable = valueDes;
          break;
        case r'questions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(LmsQuizJourneyQuestionRefDto),
                    ]),
                  )
                  as BuiltList<LmsQuizJourneyQuestionRefDto>;
          result.questions.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsQuizJourneyAttemptDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsQuizJourneyAttemptDtoBuilder();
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

class LmsQuizJourneyAttemptDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'in_progress')
  static const LmsQuizJourneyAttemptDtoStatusEnum inProgress =
      _$lmsQuizJourneyAttemptDtoStatusEnum_inProgress;
  @BuiltValueEnumConst(wireName: r'submitted')
  static const LmsQuizJourneyAttemptDtoStatusEnum submitted =
      _$lmsQuizJourneyAttemptDtoStatusEnum_submitted;
  @BuiltValueEnumConst(wireName: r'auto_submitted')
  static const LmsQuizJourneyAttemptDtoStatusEnum autoSubmitted =
      _$lmsQuizJourneyAttemptDtoStatusEnum_autoSubmitted;
  @BuiltValueEnumConst(wireName: r'expired')
  static const LmsQuizJourneyAttemptDtoStatusEnum expired =
      _$lmsQuizJourneyAttemptDtoStatusEnum_expired;
  @BuiltValueEnumConst(wireName: r'invalidated')
  static const LmsQuizJourneyAttemptDtoStatusEnum invalidated =
      _$lmsQuizJourneyAttemptDtoStatusEnum_invalidated;

  static Serializer<LmsQuizJourneyAttemptDtoStatusEnum> get serializer =>
      _$lmsQuizJourneyAttemptDtoStatusEnumSerializer;

  const LmsQuizJourneyAttemptDtoStatusEnum._(String name) : super(name);

  static BuiltSet<LmsQuizJourneyAttemptDtoStatusEnum> get values =>
      _$lmsQuizJourneyAttemptDtoStatusEnumValues;
  static LmsQuizJourneyAttemptDtoStatusEnum valueOf(String name) =>
      _$lmsQuizJourneyAttemptDtoStatusEnumValueOf(name);
}
