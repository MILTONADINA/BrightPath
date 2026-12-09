//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'learner_membership_reentry_dto.g.dart';

/// LearnerMembershipReentryDto
///
/// Properties:
/// * [learnerId]
/// * [priorMembershipId] - Prior membership that ended by withdrawal or graduation
/// * [policyVersionId] - Approved progression policy version in force
/// * [targetCohortId] - Published target cohort version
/// * [effectiveFrom]
/// * [reason]
/// * [noticeRef]
/// * [intentId]
@BuiltValue()
abstract class LearnerMembershipReentryDto
    implements
        Built<LearnerMembershipReentryDto, LearnerMembershipReentryDtoBuilder> {
  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  /// Prior membership that ended by withdrawal or graduation
  @BuiltValueField(wireName: r'prior_membership_id')
  String get priorMembershipId;

  /// Approved progression policy version in force
  @BuiltValueField(wireName: r'policy_version_id')
  String get policyVersionId;

  /// Published target cohort version
  @BuiltValueField(wireName: r'target_cohort_id')
  String get targetCohortId;

  @BuiltValueField(wireName: r'effective_from')
  String get effectiveFrom;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'notice_ref')
  String get noticeRef;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  LearnerMembershipReentryDto._();

  factory LearnerMembershipReentryDto([
    void updates(LearnerMembershipReentryDtoBuilder b),
  ]) = _$LearnerMembershipReentryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LearnerMembershipReentryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LearnerMembershipReentryDto> get serializer =>
      _$LearnerMembershipReentryDtoSerializer();
}

class _$LearnerMembershipReentryDtoSerializer
    implements PrimitiveSerializer<LearnerMembershipReentryDto> {
  @override
  final Iterable<Type> types = const [
    LearnerMembershipReentryDto,
    _$LearnerMembershipReentryDto,
  ];

  @override
  final String wireName = r'LearnerMembershipReentryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LearnerMembershipReentryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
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
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'notice_ref';
    yield serializers.serialize(
      object.noticeRef,
      specifiedType: const FullType(String),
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
    LearnerMembershipReentryDto object, {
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
    required LearnerMembershipReentryDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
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
  LearnerMembershipReentryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LearnerMembershipReentryDtoBuilder();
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
