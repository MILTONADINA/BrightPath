//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'learner_onboarding_outcome_dto.g.dart';

/// LearnerOnboardingOutcomeDto
///
/// Properties:
/// * [row] - Zero-based index of the learner in the request
/// * [intentId] - The intent id the client sent for this learner
/// * [outcome] - created: learner written now. already_recorded: intent committed earlier with the same data (restart). refused: not written; see reason
/// * [studentId] - Learner id when created or already_recorded
/// * [reason] - Why the learner was refused
@BuiltValue()
abstract class LearnerOnboardingOutcomeDto
    implements
        Built<LearnerOnboardingOutcomeDto, LearnerOnboardingOutcomeDtoBuilder> {
  /// Zero-based index of the learner in the request
  @BuiltValueField(wireName: r'row')
  num get row;

  /// The intent id the client sent for this learner
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// created: learner written now. already_recorded: intent committed earlier with the same data (restart). refused: not written; see reason
  @BuiltValueField(wireName: r'outcome')
  LearnerOnboardingOutcomeDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  created,  already_recorded,  refused,  };

  /// Learner id when created or already_recorded
  @BuiltValueField(wireName: r'student_id')
  String? get studentId;

  /// Why the learner was refused
  @BuiltValueField(wireName: r'reason')
  LearnerOnboardingOutcomeDtoReasonEnum? get reason;
  // enum reasonEnum {  intent_conflict,  admission_number_taken,  seat_quota_exhausted,  };

  LearnerOnboardingOutcomeDto._();

  factory LearnerOnboardingOutcomeDto([
    void updates(LearnerOnboardingOutcomeDtoBuilder b),
  ]) = _$LearnerOnboardingOutcomeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LearnerOnboardingOutcomeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LearnerOnboardingOutcomeDto> get serializer =>
      _$LearnerOnboardingOutcomeDtoSerializer();
}

class _$LearnerOnboardingOutcomeDtoSerializer
    implements PrimitiveSerializer<LearnerOnboardingOutcomeDto> {
  @override
  final Iterable<Type> types = const [
    LearnerOnboardingOutcomeDto,
    _$LearnerOnboardingOutcomeDto,
  ];

  @override
  final String wireName = r'LearnerOnboardingOutcomeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LearnerOnboardingOutcomeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'row';
    yield serializers.serialize(object.row, specifiedType: const FullType(num));
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(LearnerOnboardingOutcomeDtoOutcomeEnum),
    );
    if (object.studentId != null) {
      yield r'student_id';
      yield serializers.serialize(
        object.studentId,
        specifiedType: const FullType(String),
      );
    }
    if (object.reason != null) {
      yield r'reason';
      yield serializers.serialize(
        object.reason,
        specifiedType: const FullType(LearnerOnboardingOutcomeDtoReasonEnum),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    LearnerOnboardingOutcomeDto object, {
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
    required LearnerOnboardingOutcomeDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'row':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.row = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'outcome':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
              LearnerOnboardingOutcomeDtoOutcomeEnum,
            ),
          ) as LearnerOnboardingOutcomeDtoOutcomeEnum;
          result.outcome = valueDes;
          break;
        case r'student_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.studentId = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
              LearnerOnboardingOutcomeDtoReasonEnum,
            ),
          ) as LearnerOnboardingOutcomeDtoReasonEnum;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LearnerOnboardingOutcomeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LearnerOnboardingOutcomeDtoBuilder();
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

class LearnerOnboardingOutcomeDtoOutcomeEnum extends EnumClass {
  /// created: learner written now. already_recorded: intent committed earlier with the same data (restart). refused: not written; see reason
  @BuiltValueEnumConst(wireName: r'created')
  static const LearnerOnboardingOutcomeDtoOutcomeEnum created =
      _$learnerOnboardingOutcomeDtoOutcomeEnum_created;

  /// created: learner written now. already_recorded: intent committed earlier with the same data (restart). refused: not written; see reason
  @BuiltValueEnumConst(wireName: r'already_recorded')
  static const LearnerOnboardingOutcomeDtoOutcomeEnum alreadyRecorded =
      _$learnerOnboardingOutcomeDtoOutcomeEnum_alreadyRecorded;

  /// created: learner written now. already_recorded: intent committed earlier with the same data (restart). refused: not written; see reason
  @BuiltValueEnumConst(wireName: r'refused')
  static const LearnerOnboardingOutcomeDtoOutcomeEnum refused =
      _$learnerOnboardingOutcomeDtoOutcomeEnum_refused;

  static Serializer<LearnerOnboardingOutcomeDtoOutcomeEnum> get serializer =>
      _$learnerOnboardingOutcomeDtoOutcomeEnumSerializer;

  const LearnerOnboardingOutcomeDtoOutcomeEnum._(String name) : super(name);

  static BuiltSet<LearnerOnboardingOutcomeDtoOutcomeEnum> get values =>
      _$learnerOnboardingOutcomeDtoOutcomeEnumValues;
  static LearnerOnboardingOutcomeDtoOutcomeEnum valueOf(String name) =>
      _$learnerOnboardingOutcomeDtoOutcomeEnumValueOf(name);
}

class LearnerOnboardingOutcomeDtoReasonEnum extends EnumClass {
  /// Why the learner was refused
  @BuiltValueEnumConst(wireName: r'intent_conflict')
  static const LearnerOnboardingOutcomeDtoReasonEnum intentConflict =
      _$learnerOnboardingOutcomeDtoReasonEnum_intentConflict;

  /// Why the learner was refused
  @BuiltValueEnumConst(wireName: r'admission_number_taken')
  static const LearnerOnboardingOutcomeDtoReasonEnum admissionNumberTaken =
      _$learnerOnboardingOutcomeDtoReasonEnum_admissionNumberTaken;

  /// Why the learner was refused
  @BuiltValueEnumConst(wireName: r'seat_quota_exhausted')
  static const LearnerOnboardingOutcomeDtoReasonEnum seatQuotaExhausted =
      _$learnerOnboardingOutcomeDtoReasonEnum_seatQuotaExhausted;

  static Serializer<LearnerOnboardingOutcomeDtoReasonEnum> get serializer =>
      _$learnerOnboardingOutcomeDtoReasonEnumSerializer;

  const LearnerOnboardingOutcomeDtoReasonEnum._(String name) : super(name);

  static BuiltSet<LearnerOnboardingOutcomeDtoReasonEnum> get values =>
      _$learnerOnboardingOutcomeDtoReasonEnumValues;
  static LearnerOnboardingOutcomeDtoReasonEnum valueOf(String name) =>
      _$learnerOnboardingOutcomeDtoReasonEnumValueOf(name);
}
