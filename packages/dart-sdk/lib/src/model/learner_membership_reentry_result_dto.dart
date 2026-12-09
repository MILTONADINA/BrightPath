//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/learner_membership_reentry_revalidation_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'learner_membership_reentry_result_dto.g.dart';

/// LearnerMembershipReentryResultDto
///
/// Properties:
/// * [id]
/// * [learnerId]
/// * [priorMembershipId] - Referenced, never reopened or edited
/// * [effectId] - The new membership
/// * [policyVersionId]
/// * [targetCohortId]
/// * [effectiveFrom]
/// * [intentId]
/// * [createdAt]
/// * [revalidation]
@BuiltValue()
abstract class LearnerMembershipReentryResultDto
    implements
        Built<
          LearnerMembershipReentryResultDto,
          LearnerMembershipReentryResultDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  /// Referenced, never reopened or edited
  @BuiltValueField(wireName: r'prior_membership_id')
  String get priorMembershipId;

  /// The new membership
  @BuiltValueField(wireName: r'effect_id')
  String get effectId;

  @BuiltValueField(wireName: r'policy_version_id')
  String get policyVersionId;

  @BuiltValueField(wireName: r'target_cohort_id')
  String get targetCohortId;

  @BuiltValueField(wireName: r'effective_from')
  String get effectiveFrom;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'revalidation')
  LearnerMembershipReentryRevalidationDto get revalidation;

  LearnerMembershipReentryResultDto._();

  factory LearnerMembershipReentryResultDto([
    void updates(LearnerMembershipReentryResultDtoBuilder b),
  ]) = _$LearnerMembershipReentryResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LearnerMembershipReentryResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LearnerMembershipReentryResultDto> get serializer =>
      _$LearnerMembershipReentryResultDtoSerializer();
}

class _$LearnerMembershipReentryResultDtoSerializer
    implements PrimitiveSerializer<LearnerMembershipReentryResultDto> {
  @override
  final Iterable<Type> types = const [
    LearnerMembershipReentryResultDto,
    _$LearnerMembershipReentryResultDto,
  ];

  @override
  final String wireName = r'LearnerMembershipReentryResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LearnerMembershipReentryResultDto object, {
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
    yield r'prior_membership_id';
    yield serializers.serialize(
      object.priorMembershipId,
      specifiedType: const FullType(String),
    );
    yield r'effect_id';
    yield serializers.serialize(
      object.effectId,
      specifiedType: const FullType(String),
    );
    yield r'policy_version_id';
    yield serializers.serialize(
      object.policyVersionId,
      specifiedType: const FullType(String),
    );
    yield r'target_cohort_id';
    yield serializers.serialize(
      object.targetCohortId,
      specifiedType: const FullType(String),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(String),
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
    yield r'revalidation';
    yield serializers.serialize(
      object.revalidation,
      specifiedType: const FullType(LearnerMembershipReentryRevalidationDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LearnerMembershipReentryResultDto object, {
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
    required LearnerMembershipReentryResultDtoBuilder result,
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
        case r'prior_membership_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.priorMembershipId = valueDes;
          break;
        case r'effect_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.effectId = valueDes;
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
        case r'target_cohort_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.targetCohortId = valueDes;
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
        case r'revalidation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LearnerMembershipReentryRevalidationDto,
                    ),
                  )
                  as LearnerMembershipReentryRevalidationDto;
          result.revalidation.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LearnerMembershipReentryResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LearnerMembershipReentryResultDtoBuilder();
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
