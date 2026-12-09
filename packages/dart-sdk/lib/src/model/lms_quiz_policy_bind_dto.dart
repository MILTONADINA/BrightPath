//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_quiz_policy_bind_dto.g.dart';

/// LmsQuizPolicyBindDto
///
/// Properties:
/// * [intentId]
/// * [maxScore] - Exact decimal string.
/// * [scoreUnit]
/// * [scorePrecision]
/// * [scoringPolicyRef]
/// * [publicationPolicyRef]
/// * [timingPolicyRef]
/// * [accommodationPolicyRef] - Opaque id of an lms_accommodation_partitions row (FR-004).
/// * [attemptPolicyRef]
/// * [deliveryPolicyRef]
/// * [integrityPolicyRef]
/// * [proctoringReviewRef] - Separately reviewed proctoring policy; never a Boolean.
/// * [attemptsAllowed]
/// * [explanationPolicy]
/// * [durationSeconds]
/// * [opensAt] - Canonical instant with offset.
/// * [closesAt]
/// * [opensInclusive] - Whether the opening instant itself is inside the window.
/// * [closesInclusive] - Whether the closing instant itself is inside the window.
/// * [localTimezone]
/// * [calendarVersion]
@BuiltValue()
abstract class LmsQuizPolicyBindDto
    implements Built<LmsQuizPolicyBindDto, LmsQuizPolicyBindDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Exact decimal string.
  @BuiltValueField(wireName: r'max_score')
  String get maxScore;

  @BuiltValueField(wireName: r'score_unit')
  String get scoreUnit;

  @BuiltValueField(wireName: r'score_precision')
  num get scorePrecision;

  @BuiltValueField(wireName: r'scoring_policy_ref')
  String get scoringPolicyRef;

  @BuiltValueField(wireName: r'publication_policy_ref')
  String get publicationPolicyRef;

  @BuiltValueField(wireName: r'timing_policy_ref')
  String get timingPolicyRef;

  /// Opaque id of an lms_accommodation_partitions row (FR-004).
  @BuiltValueField(wireName: r'accommodation_policy_ref')
  String get accommodationPolicyRef;

  @BuiltValueField(wireName: r'attempt_policy_ref')
  String get attemptPolicyRef;

  @BuiltValueField(wireName: r'delivery_policy_ref')
  String get deliveryPolicyRef;

  @BuiltValueField(wireName: r'integrity_policy_ref')
  String get integrityPolicyRef;

  /// Separately reviewed proctoring policy; never a Boolean.
  @BuiltValueField(wireName: r'proctoring_review_ref')
  String? get proctoringReviewRef;

  @BuiltValueField(wireName: r'attempts_allowed')
  num get attemptsAllowed;

  @BuiltValueField(wireName: r'explanation_policy')
  LmsQuizPolicyBindDtoExplanationPolicyEnum get explanationPolicy;
  // enum explanationPolicyEnum {  NEVER,  AFTER_WINDOW_CLOSE,  AFTER_RESULT_RELEASE,  };

  @BuiltValueField(wireName: r'duration_seconds')
  num get durationSeconds;

  /// Canonical instant with offset.
  @BuiltValueField(wireName: r'opens_at')
  DateTime get opensAt;

  @BuiltValueField(wireName: r'closes_at')
  DateTime get closesAt;

  /// Whether the opening instant itself is inside the window.
  @BuiltValueField(wireName: r'opens_inclusive')
  bool get opensInclusive;

  /// Whether the closing instant itself is inside the window.
  @BuiltValueField(wireName: r'closes_inclusive')
  bool get closesInclusive;

  @BuiltValueField(wireName: r'local_timezone')
  String get localTimezone;

  @BuiltValueField(wireName: r'calendar_version')
  String get calendarVersion;

  LmsQuizPolicyBindDto._();

  factory LmsQuizPolicyBindDto([void updates(LmsQuizPolicyBindDtoBuilder b)]) =
      _$LmsQuizPolicyBindDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsQuizPolicyBindDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsQuizPolicyBindDto> get serializer =>
      _$LmsQuizPolicyBindDtoSerializer();
}

class _$LmsQuizPolicyBindDtoSerializer
    implements PrimitiveSerializer<LmsQuizPolicyBindDto> {
  @override
  final Iterable<Type> types = const [
    LmsQuizPolicyBindDto,
    _$LmsQuizPolicyBindDto,
  ];

  @override
  final String wireName = r'LmsQuizPolicyBindDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsQuizPolicyBindDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'max_score';
    yield serializers.serialize(
      object.maxScore,
      specifiedType: const FullType(String),
    );
    yield r'score_unit';
    yield serializers.serialize(
      object.scoreUnit,
      specifiedType: const FullType(String),
    );
    yield r'score_precision';
    yield serializers.serialize(
      object.scorePrecision,
      specifiedType: const FullType(num),
    );
    yield r'scoring_policy_ref';
    yield serializers.serialize(
      object.scoringPolicyRef,
      specifiedType: const FullType(String),
    );
    yield r'publication_policy_ref';
    yield serializers.serialize(
      object.publicationPolicyRef,
      specifiedType: const FullType(String),
    );
    yield r'timing_policy_ref';
    yield serializers.serialize(
      object.timingPolicyRef,
      specifiedType: const FullType(String),
    );
    yield r'accommodation_policy_ref';
    yield serializers.serialize(
      object.accommodationPolicyRef,
      specifiedType: const FullType(String),
    );
    yield r'attempt_policy_ref';
    yield serializers.serialize(
      object.attemptPolicyRef,
      specifiedType: const FullType(String),
    );
    yield r'delivery_policy_ref';
    yield serializers.serialize(
      object.deliveryPolicyRef,
      specifiedType: const FullType(String),
    );
    yield r'integrity_policy_ref';
    yield serializers.serialize(
      object.integrityPolicyRef,
      specifiedType: const FullType(String),
    );
    if (object.proctoringReviewRef != null) {
      yield r'proctoring_review_ref';
      yield serializers.serialize(
        object.proctoringReviewRef,
        specifiedType: const FullType(String),
      );
    }
    yield r'attempts_allowed';
    yield serializers.serialize(
      object.attemptsAllowed,
      specifiedType: const FullType(num),
    );
    yield r'explanation_policy';
    yield serializers.serialize(
      object.explanationPolicy,
      specifiedType: const FullType(LmsQuizPolicyBindDtoExplanationPolicyEnum),
    );
    yield r'duration_seconds';
    yield serializers.serialize(
      object.durationSeconds,
      specifiedType: const FullType(num),
    );
    yield r'opens_at';
    yield serializers.serialize(
      object.opensAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'closes_at';
    yield serializers.serialize(
      object.closesAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'opens_inclusive';
    yield serializers.serialize(
      object.opensInclusive,
      specifiedType: const FullType(bool),
    );
    yield r'closes_inclusive';
    yield serializers.serialize(
      object.closesInclusive,
      specifiedType: const FullType(bool),
    );
    yield r'local_timezone';
    yield serializers.serialize(
      object.localTimezone,
      specifiedType: const FullType(String),
    );
    yield r'calendar_version';
    yield serializers.serialize(
      object.calendarVersion,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsQuizPolicyBindDto object, {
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
    required LmsQuizPolicyBindDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'max_score':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.maxScore = valueDes;
          break;
        case r'score_unit':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.scoreUnit = valueDes;
          break;
        case r'score_precision':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.scorePrecision = valueDes;
          break;
        case r'scoring_policy_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.scoringPolicyRef = valueDes;
          break;
        case r'publication_policy_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.publicationPolicyRef = valueDes;
          break;
        case r'timing_policy_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.timingPolicyRef = valueDes;
          break;
        case r'accommodation_policy_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.accommodationPolicyRef = valueDes;
          break;
        case r'attempt_policy_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.attemptPolicyRef = valueDes;
          break;
        case r'delivery_policy_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.deliveryPolicyRef = valueDes;
          break;
        case r'integrity_policy_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.integrityPolicyRef = valueDes;
          break;
        case r'proctoring_review_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.proctoringReviewRef = valueDes;
          break;
        case r'attempts_allowed':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.attemptsAllowed = valueDes;
          break;
        case r'explanation_policy':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsQuizPolicyBindDtoExplanationPolicyEnum,
                    ),
                  )
                  as LmsQuizPolicyBindDtoExplanationPolicyEnum;
          result.explanationPolicy = valueDes;
          break;
        case r'duration_seconds':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.durationSeconds = valueDes;
          break;
        case r'opens_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.opensAt = valueDes;
          break;
        case r'closes_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.closesAt = valueDes;
          break;
        case r'opens_inclusive':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.opensInclusive = valueDes;
          break;
        case r'closes_inclusive':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.closesInclusive = valueDes;
          break;
        case r'local_timezone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.localTimezone = valueDes;
          break;
        case r'calendar_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.calendarVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsQuizPolicyBindDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsQuizPolicyBindDtoBuilder();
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

class LmsQuizPolicyBindDtoExplanationPolicyEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'NEVER')
  static const LmsQuizPolicyBindDtoExplanationPolicyEnum NEVER =
      _$lmsQuizPolicyBindDtoExplanationPolicyEnum_NEVER;
  @BuiltValueEnumConst(wireName: r'AFTER_WINDOW_CLOSE')
  static const LmsQuizPolicyBindDtoExplanationPolicyEnum AFTER_WINDOW_CLOSE =
      _$lmsQuizPolicyBindDtoExplanationPolicyEnum_AFTER_WINDOW_CLOSE;
  @BuiltValueEnumConst(wireName: r'AFTER_RESULT_RELEASE')
  static const LmsQuizPolicyBindDtoExplanationPolicyEnum AFTER_RESULT_RELEASE =
      _$lmsQuizPolicyBindDtoExplanationPolicyEnum_AFTER_RESULT_RELEASE;

  static Serializer<LmsQuizPolicyBindDtoExplanationPolicyEnum> get serializer =>
      _$lmsQuizPolicyBindDtoExplanationPolicyEnumSerializer;

  const LmsQuizPolicyBindDtoExplanationPolicyEnum._(String name) : super(name);

  static BuiltSet<LmsQuizPolicyBindDtoExplanationPolicyEnum> get values =>
      _$lmsQuizPolicyBindDtoExplanationPolicyEnumValues;
  static LmsQuizPolicyBindDtoExplanationPolicyEnum valueOf(String name) =>
      _$lmsQuizPolicyBindDtoExplanationPolicyEnumValueOf(name);
}
