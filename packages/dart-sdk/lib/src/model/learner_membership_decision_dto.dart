//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/learner_membership_evidence_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'learner_membership_decision_dto.g.dart';

/// LearnerMembershipDecisionDto
///
/// Properties:
/// * [kind]
/// * [learnerId]
/// * [sourceMembershipId] - The active membership this decision transitions from (compare-and-set: a membership changed meanwhile is a conflict)
/// * [policyVersionId] - Approved progression policy version in force
/// * [evidence]
/// * [reason] - Reason for the decision (restricted projection)
/// * [effectiveFrom] - School-local effective date (YYYY-MM-DD)
/// * [targetCohortId] - Published target cohort version (promote and repeat only)
/// * [noticeRef] - Opaque reference to the notice issued under the policy
/// * [appealRef] - Opaque reference to the appeal route stated in the notice
/// * [applyMode] - immediate: effective now; batch: approved for a later batch
/// * [intentId] - Client intent id (ZERO_OR_ONE)
@BuiltValue()
abstract class LearnerMembershipDecisionDto
    implements
        Built<
          LearnerMembershipDecisionDto,
          LearnerMembershipDecisionDtoBuilder
        > {
  @BuiltValueField(wireName: r'kind')
  LearnerMembershipDecisionDtoKindEnum get kind;
  // enum kindEnum {  promote,  repeat,  graduate,  };

  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  /// The active membership this decision transitions from (compare-and-set: a membership changed meanwhile is a conflict)
  @BuiltValueField(wireName: r'source_membership_id')
  String get sourceMembershipId;

  /// Approved progression policy version in force
  @BuiltValueField(wireName: r'policy_version_id')
  String get policyVersionId;

  @BuiltValueField(wireName: r'evidence')
  LearnerMembershipEvidenceDto get evidence;

  /// Reason for the decision (restricted projection)
  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// School-local effective date (YYYY-MM-DD)
  @BuiltValueField(wireName: r'effective_from')
  String get effectiveFrom;

  /// Published target cohort version (promote and repeat only)
  @BuiltValueField(wireName: r'target_cohort_id')
  String? get targetCohortId;

  /// Opaque reference to the notice issued under the policy
  @BuiltValueField(wireName: r'notice_ref')
  String get noticeRef;

  /// Opaque reference to the appeal route stated in the notice
  @BuiltValueField(wireName: r'appeal_ref')
  String get appealRef;

  /// immediate: effective now; batch: approved for a later batch
  @BuiltValueField(wireName: r'apply_mode')
  LearnerMembershipDecisionDtoApplyModeEnum get applyMode;
  // enum applyModeEnum {  immediate,  batch,  };

  /// Client intent id (ZERO_OR_ONE)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  LearnerMembershipDecisionDto._();

  factory LearnerMembershipDecisionDto([
    void updates(LearnerMembershipDecisionDtoBuilder b),
  ]) = _$LearnerMembershipDecisionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LearnerMembershipDecisionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LearnerMembershipDecisionDto> get serializer =>
      _$LearnerMembershipDecisionDtoSerializer();
}

class _$LearnerMembershipDecisionDtoSerializer
    implements PrimitiveSerializer<LearnerMembershipDecisionDto> {
  @override
  final Iterable<Type> types = const [
    LearnerMembershipDecisionDto,
    _$LearnerMembershipDecisionDto,
  ];

  @override
  final String wireName = r'LearnerMembershipDecisionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LearnerMembershipDecisionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(LearnerMembershipDecisionDtoKindEnum),
    );
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
      specifiedType: const FullType(String),
    );
    yield r'source_membership_id';
    yield serializers.serialize(
      object.sourceMembershipId,
      specifiedType: const FullType(String),
    );
    yield r'policy_version_id';
    yield serializers.serialize(
      object.policyVersionId,
      specifiedType: const FullType(String),
    );
    yield r'evidence';
    yield serializers.serialize(
      object.evidence,
      specifiedType: const FullType(LearnerMembershipEvidenceDto),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(String),
    );
    if (object.targetCohortId != null) {
      yield r'target_cohort_id';
      yield serializers.serialize(
        object.targetCohortId,
        specifiedType: const FullType(String),
      );
    }
    yield r'notice_ref';
    yield serializers.serialize(
      object.noticeRef,
      specifiedType: const FullType(String),
    );
    yield r'appeal_ref';
    yield serializers.serialize(
      object.appealRef,
      specifiedType: const FullType(String),
    );
    yield r'apply_mode';
    yield serializers.serialize(
      object.applyMode,
      specifiedType: const FullType(LearnerMembershipDecisionDtoApplyModeEnum),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LearnerMembershipDecisionDto object, {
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
    required LearnerMembershipDecisionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LearnerMembershipDecisionDtoKindEnum,
                    ),
                  )
                  as LearnerMembershipDecisionDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'learner_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerId = valueDes;
          break;
        case r'source_membership_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sourceMembershipId = valueDes;
          break;
        case r'policy_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.policyVersionId = valueDes;
          break;
        case r'evidence':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(LearnerMembershipEvidenceDto),
                  )
                  as LearnerMembershipEvidenceDto;
          result.evidence.replace(valueDes);
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        case r'effective_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.effectiveFrom = valueDes;
          break;
        case r'target_cohort_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.targetCohortId = valueDes;
          break;
        case r'notice_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.noticeRef = valueDes;
          break;
        case r'appeal_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.appealRef = valueDes;
          break;
        case r'apply_mode':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LearnerMembershipDecisionDtoApplyModeEnum,
                    ),
                  )
                  as LearnerMembershipDecisionDtoApplyModeEnum;
          result.applyMode = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LearnerMembershipDecisionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LearnerMembershipDecisionDtoBuilder();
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

class LearnerMembershipDecisionDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'promote')
  static const LearnerMembershipDecisionDtoKindEnum promote =
      _$learnerMembershipDecisionDtoKindEnum_promote;
  @BuiltValueEnumConst(wireName: r'repeat')
  static const LearnerMembershipDecisionDtoKindEnum repeat =
      _$learnerMembershipDecisionDtoKindEnum_repeat;
  @BuiltValueEnumConst(wireName: r'graduate')
  static const LearnerMembershipDecisionDtoKindEnum graduate =
      _$learnerMembershipDecisionDtoKindEnum_graduate;

  static Serializer<LearnerMembershipDecisionDtoKindEnum> get serializer =>
      _$learnerMembershipDecisionDtoKindEnumSerializer;

  const LearnerMembershipDecisionDtoKindEnum._(String name) : super(name);

  static BuiltSet<LearnerMembershipDecisionDtoKindEnum> get values =>
      _$learnerMembershipDecisionDtoKindEnumValues;
  static LearnerMembershipDecisionDtoKindEnum valueOf(String name) =>
      _$learnerMembershipDecisionDtoKindEnumValueOf(name);
}

class LearnerMembershipDecisionDtoApplyModeEnum extends EnumClass {
  /// immediate: effective now; batch: approved for a later batch
  @BuiltValueEnumConst(wireName: r'immediate')
  static const LearnerMembershipDecisionDtoApplyModeEnum immediate =
      _$learnerMembershipDecisionDtoApplyModeEnum_immediate;

  /// immediate: effective now; batch: approved for a later batch
  @BuiltValueEnumConst(wireName: r'batch')
  static const LearnerMembershipDecisionDtoApplyModeEnum batch =
      _$learnerMembershipDecisionDtoApplyModeEnum_batch;

  static Serializer<LearnerMembershipDecisionDtoApplyModeEnum> get serializer =>
      _$learnerMembershipDecisionDtoApplyModeEnumSerializer;

  const LearnerMembershipDecisionDtoApplyModeEnum._(String name) : super(name);

  static BuiltSet<LearnerMembershipDecisionDtoApplyModeEnum> get values =>
      _$learnerMembershipDecisionDtoApplyModeEnumValues;
  static LearnerMembershipDecisionDtoApplyModeEnum valueOf(String name) =>
      _$learnerMembershipDecisionDtoApplyModeEnumValueOf(name);
}
