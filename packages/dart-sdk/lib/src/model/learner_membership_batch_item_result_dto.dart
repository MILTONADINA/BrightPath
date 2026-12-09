//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'learner_membership_batch_item_result_dto.g.dart';

/// LearnerMembershipBatchItemResultDto
///
/// Properties:
/// * [decisionId]
/// * [itemIntentId] - Stable per-item intent, reused on every resume
/// * [effectId] - Server effect id (the membership the item produced); null until the item succeeded or was skipped as already applied
/// * [outcome] - null: not yet applied (the batch was interrupted before this item)
/// * [outcomeReason]
@BuiltValue()
abstract class LearnerMembershipBatchItemResultDto
    implements
        Built<
          LearnerMembershipBatchItemResultDto,
          LearnerMembershipBatchItemResultDtoBuilder
        > {
  @BuiltValueField(wireName: r'decision_id')
  String get decisionId;

  /// Stable per-item intent, reused on every resume
  @BuiltValueField(wireName: r'item_intent_id')
  String get itemIntentId;

  /// Server effect id (the membership the item produced); null until the item succeeded or was skipped as already applied
  @BuiltValueField(wireName: r'effect_id')
  String? get effectId;

  /// null: not yet applied (the batch was interrupted before this item)
  @BuiltValueField(wireName: r'outcome')
  LearnerMembershipBatchItemResultDtoOutcomeEnum? get outcome;
  // enum outcomeEnum {  succeeded,  failed,  skipped,  };

  @BuiltValueField(wireName: r'outcome_reason')
  LearnerMembershipBatchItemResultDtoOutcomeReasonEnum? get outcomeReason;
  // enum outcomeReasonEnum {  capacity,  cohort_unavailable,  conflict,  no_active_membership,  decision_not_approved,  decision_superseded,  already_applied,  refused,  };

  LearnerMembershipBatchItemResultDto._();

  factory LearnerMembershipBatchItemResultDto([
    void updates(LearnerMembershipBatchItemResultDtoBuilder b),
  ]) = _$LearnerMembershipBatchItemResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LearnerMembershipBatchItemResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LearnerMembershipBatchItemResultDto> get serializer =>
      _$LearnerMembershipBatchItemResultDtoSerializer();
}

class _$LearnerMembershipBatchItemResultDtoSerializer
    implements PrimitiveSerializer<LearnerMembershipBatchItemResultDto> {
  @override
  final Iterable<Type> types = const [
    LearnerMembershipBatchItemResultDto,
    _$LearnerMembershipBatchItemResultDto,
  ];

  @override
  final String wireName = r'LearnerMembershipBatchItemResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LearnerMembershipBatchItemResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'decision_id';
    yield serializers.serialize(
      object.decisionId,
      specifiedType: const FullType(String),
    );
    yield r'item_intent_id';
    yield serializers.serialize(
      object.itemIntentId,
      specifiedType: const FullType(String),
    );
    yield r'effect_id';
    yield object.effectId == null
        ? null
        : serializers.serialize(
            object.effectId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'outcome';
    yield object.outcome == null
        ? null
        : serializers.serialize(
            object.outcome,
            specifiedType: const FullType.nullable(
              LearnerMembershipBatchItemResultDtoOutcomeEnum,
            ),
          );
    yield r'outcome_reason';
    yield object.outcomeReason == null
        ? null
        : serializers.serialize(
            object.outcomeReason,
            specifiedType: const FullType.nullable(
              LearnerMembershipBatchItemResultDtoOutcomeReasonEnum,
            ),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    LearnerMembershipBatchItemResultDto object, {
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
    required LearnerMembershipBatchItemResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'decision_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.decisionId = valueDes;
          break;
        case r'item_intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.itemIntentId = valueDes;
          break;
        case r'effect_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.effectId = valueDes;
          break;
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      LearnerMembershipBatchItemResultDtoOutcomeEnum,
                    ),
                  )
                  as LearnerMembershipBatchItemResultDtoOutcomeEnum?;
          if (valueDes == null) continue;
          result.outcome = valueDes;
          break;
        case r'outcome_reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      LearnerMembershipBatchItemResultDtoOutcomeReasonEnum,
                    ),
                  )
                  as LearnerMembershipBatchItemResultDtoOutcomeReasonEnum?;
          if (valueDes == null) continue;
          result.outcomeReason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LearnerMembershipBatchItemResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LearnerMembershipBatchItemResultDtoBuilder();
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

class LearnerMembershipBatchItemResultDtoOutcomeEnum extends EnumClass {
  /// null: not yet applied (the batch was interrupted before this item)
  @BuiltValueEnumConst(wireName: r'succeeded')
  static const LearnerMembershipBatchItemResultDtoOutcomeEnum succeeded =
      _$learnerMembershipBatchItemResultDtoOutcomeEnum_succeeded;

  /// null: not yet applied (the batch was interrupted before this item)
  @BuiltValueEnumConst(wireName: r'failed')
  static const LearnerMembershipBatchItemResultDtoOutcomeEnum failed =
      _$learnerMembershipBatchItemResultDtoOutcomeEnum_failed;

  /// null: not yet applied (the batch was interrupted before this item)
  @BuiltValueEnumConst(wireName: r'skipped')
  static const LearnerMembershipBatchItemResultDtoOutcomeEnum skipped =
      _$learnerMembershipBatchItemResultDtoOutcomeEnum_skipped;

  static Serializer<LearnerMembershipBatchItemResultDtoOutcomeEnum>
  get serializer => _$learnerMembershipBatchItemResultDtoOutcomeEnumSerializer;

  const LearnerMembershipBatchItemResultDtoOutcomeEnum._(String name)
    : super(name);

  static BuiltSet<LearnerMembershipBatchItemResultDtoOutcomeEnum> get values =>
      _$learnerMembershipBatchItemResultDtoOutcomeEnumValues;
  static LearnerMembershipBatchItemResultDtoOutcomeEnum valueOf(String name) =>
      _$learnerMembershipBatchItemResultDtoOutcomeEnumValueOf(name);
}

class LearnerMembershipBatchItemResultDtoOutcomeReasonEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'capacity')
  static const LearnerMembershipBatchItemResultDtoOutcomeReasonEnum capacity =
      _$learnerMembershipBatchItemResultDtoOutcomeReasonEnum_capacity;
  @BuiltValueEnumConst(wireName: r'cohort_unavailable')
  static const LearnerMembershipBatchItemResultDtoOutcomeReasonEnum
  cohortUnavailable =
      _$learnerMembershipBatchItemResultDtoOutcomeReasonEnum_cohortUnavailable;
  @BuiltValueEnumConst(wireName: r'conflict')
  static const LearnerMembershipBatchItemResultDtoOutcomeReasonEnum conflict =
      _$learnerMembershipBatchItemResultDtoOutcomeReasonEnum_conflict;
  @BuiltValueEnumConst(wireName: r'no_active_membership')
  static const LearnerMembershipBatchItemResultDtoOutcomeReasonEnum
  noActiveMembership =
      _$learnerMembershipBatchItemResultDtoOutcomeReasonEnum_noActiveMembership;
  @BuiltValueEnumConst(wireName: r'decision_not_approved')
  static const LearnerMembershipBatchItemResultDtoOutcomeReasonEnum
  decisionNotApproved =
      _$learnerMembershipBatchItemResultDtoOutcomeReasonEnum_decisionNotApproved;
  @BuiltValueEnumConst(wireName: r'decision_superseded')
  static const LearnerMembershipBatchItemResultDtoOutcomeReasonEnum
  decisionSuperseded =
      _$learnerMembershipBatchItemResultDtoOutcomeReasonEnum_decisionSuperseded;
  @BuiltValueEnumConst(wireName: r'already_applied')
  static const LearnerMembershipBatchItemResultDtoOutcomeReasonEnum
  alreadyApplied =
      _$learnerMembershipBatchItemResultDtoOutcomeReasonEnum_alreadyApplied;
  @BuiltValueEnumConst(wireName: r'refused')
  static const LearnerMembershipBatchItemResultDtoOutcomeReasonEnum refused =
      _$learnerMembershipBatchItemResultDtoOutcomeReasonEnum_refused;

  static Serializer<LearnerMembershipBatchItemResultDtoOutcomeReasonEnum>
  get serializer =>
      _$learnerMembershipBatchItemResultDtoOutcomeReasonEnumSerializer;

  const LearnerMembershipBatchItemResultDtoOutcomeReasonEnum._(String name)
    : super(name);

  static BuiltSet<LearnerMembershipBatchItemResultDtoOutcomeReasonEnum>
  get values => _$learnerMembershipBatchItemResultDtoOutcomeReasonEnumValues;
  static LearnerMembershipBatchItemResultDtoOutcomeReasonEnum valueOf(
    String name,
  ) => _$learnerMembershipBatchItemResultDtoOutcomeReasonEnumValueOf(name);
}
