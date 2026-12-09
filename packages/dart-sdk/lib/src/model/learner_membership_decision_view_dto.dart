//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'learner_membership_decision_view_dto.g.dart';

/// LearnerMembershipDecisionViewDto
///
/// Properties:
/// * [id]
/// * [learnerId]
/// * [kind]
/// * [status]
/// * [policyVersionId]
/// * [evidenceSnapshotRef]
/// * [effectiveFrom] - School-local date
/// * [targetCohortId]
/// * [sourceMembershipId]
/// * [effectId] - Server effect id: the new membership, or the closed one on graduation; null while not effective
/// * [noticeRef]
/// * [appealRef]
/// * [reason] - Restricted: only for the decider, the appeal reviewer and holders of progression.reasons.read
/// * [intentId]
/// * [createdAt]
@BuiltValue()
abstract class LearnerMembershipDecisionViewDto
    implements
        Built<
          LearnerMembershipDecisionViewDto,
          LearnerMembershipDecisionViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  @BuiltValueField(wireName: r'kind')
  LearnerMembershipDecisionViewDtoKindEnum get kind;
  // enum kindEnum {  promote,  repeat,  graduate,  };

  @BuiltValueField(wireName: r'status')
  LearnerMembershipDecisionViewDtoStatusEnum get status;
  // enum statusEnum {  effective,  approved,  pending_prerequisites,  };

  @BuiltValueField(wireName: r'policy_version_id')
  String get policyVersionId;

  @BuiltValueField(wireName: r'evidence_snapshot_ref')
  String get evidenceSnapshotRef;

  /// School-local date
  @BuiltValueField(wireName: r'effective_from')
  String get effectiveFrom;

  @BuiltValueField(wireName: r'target_cohort_id')
  String? get targetCohortId;

  @BuiltValueField(wireName: r'source_membership_id')
  String? get sourceMembershipId;

  /// Server effect id: the new membership, or the closed one on graduation; null while not effective
  @BuiltValueField(wireName: r'effect_id')
  String? get effectId;

  @BuiltValueField(wireName: r'notice_ref')
  String get noticeRef;

  @BuiltValueField(wireName: r'appeal_ref')
  String get appealRef;

  /// Restricted: only for the decider, the appeal reviewer and holders of progression.reasons.read
  @BuiltValueField(wireName: r'reason')
  String? get reason;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  LearnerMembershipDecisionViewDto._();

  factory LearnerMembershipDecisionViewDto([
    void updates(LearnerMembershipDecisionViewDtoBuilder b),
  ]) = _$LearnerMembershipDecisionViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LearnerMembershipDecisionViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LearnerMembershipDecisionViewDto> get serializer =>
      _$LearnerMembershipDecisionViewDtoSerializer();
}

class _$LearnerMembershipDecisionViewDtoSerializer
    implements PrimitiveSerializer<LearnerMembershipDecisionViewDto> {
  @override
  final Iterable<Type> types = const [
    LearnerMembershipDecisionViewDto,
    _$LearnerMembershipDecisionViewDto,
  ];

  @override
  final String wireName = r'LearnerMembershipDecisionViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LearnerMembershipDecisionViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(LearnerMembershipDecisionViewDtoKindEnum),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(LearnerMembershipDecisionViewDtoStatusEnum),
    );
    yield r'policy_version_id';
    yield serializers.serialize(
      object.policyVersionId,
      specifiedType: const FullType(String),
    );
    yield r'evidence_snapshot_ref';
    yield serializers.serialize(
      object.evidenceSnapshotRef,
      specifiedType: const FullType(String),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(String),
    );
    yield r'target_cohort_id';
    yield object.targetCohortId == null
        ? null
        : serializers.serialize(
            object.targetCohortId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'source_membership_id';
    yield object.sourceMembershipId == null
        ? null
        : serializers.serialize(
            object.sourceMembershipId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'effect_id';
    yield object.effectId == null
        ? null
        : serializers.serialize(
            object.effectId,
            specifiedType: const FullType.nullable(String),
          );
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
    yield r'reason';
    yield object.reason == null
        ? null
        : serializers.serialize(
            object.reason,
            specifiedType: const FullType.nullable(String),
          );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LearnerMembershipDecisionViewDto object, {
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
    required LearnerMembershipDecisionViewDtoBuilder result,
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
        case r'learner_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerId = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LearnerMembershipDecisionViewDtoKindEnum,
                    ),
                  )
                  as LearnerMembershipDecisionViewDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LearnerMembershipDecisionViewDtoStatusEnum,
                    ),
                  )
                  as LearnerMembershipDecisionViewDtoStatusEnum;
          result.status = valueDes;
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
        case r'evidence_snapshot_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceSnapshotRef = valueDes;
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
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.targetCohortId = valueDes;
          break;
        case r'source_membership_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.sourceMembershipId = valueDes;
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
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.reason = valueDes;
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
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LearnerMembershipDecisionViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LearnerMembershipDecisionViewDtoBuilder();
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

class LearnerMembershipDecisionViewDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'promote')
  static const LearnerMembershipDecisionViewDtoKindEnum promote =
      _$learnerMembershipDecisionViewDtoKindEnum_promote;
  @BuiltValueEnumConst(wireName: r'repeat')
  static const LearnerMembershipDecisionViewDtoKindEnum repeat =
      _$learnerMembershipDecisionViewDtoKindEnum_repeat;
  @BuiltValueEnumConst(wireName: r'graduate')
  static const LearnerMembershipDecisionViewDtoKindEnum graduate =
      _$learnerMembershipDecisionViewDtoKindEnum_graduate;

  static Serializer<LearnerMembershipDecisionViewDtoKindEnum> get serializer =>
      _$learnerMembershipDecisionViewDtoKindEnumSerializer;

  const LearnerMembershipDecisionViewDtoKindEnum._(String name) : super(name);

  static BuiltSet<LearnerMembershipDecisionViewDtoKindEnum> get values =>
      _$learnerMembershipDecisionViewDtoKindEnumValues;
  static LearnerMembershipDecisionViewDtoKindEnum valueOf(String name) =>
      _$learnerMembershipDecisionViewDtoKindEnumValueOf(name);
}

class LearnerMembershipDecisionViewDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'effective')
  static const LearnerMembershipDecisionViewDtoStatusEnum effective =
      _$learnerMembershipDecisionViewDtoStatusEnum_effective;
  @BuiltValueEnumConst(wireName: r'approved')
  static const LearnerMembershipDecisionViewDtoStatusEnum approved =
      _$learnerMembershipDecisionViewDtoStatusEnum_approved;
  @BuiltValueEnumConst(wireName: r'pending_prerequisites')
  static const LearnerMembershipDecisionViewDtoStatusEnum pendingPrerequisites =
      _$learnerMembershipDecisionViewDtoStatusEnum_pendingPrerequisites;

  static Serializer<LearnerMembershipDecisionViewDtoStatusEnum>
  get serializer => _$learnerMembershipDecisionViewDtoStatusEnumSerializer;

  const LearnerMembershipDecisionViewDtoStatusEnum._(String name) : super(name);

  static BuiltSet<LearnerMembershipDecisionViewDtoStatusEnum> get values =>
      _$learnerMembershipDecisionViewDtoStatusEnumValues;
  static LearnerMembershipDecisionViewDtoStatusEnum valueOf(String name) =>
      _$learnerMembershipDecisionViewDtoStatusEnumValueOf(name);
}
