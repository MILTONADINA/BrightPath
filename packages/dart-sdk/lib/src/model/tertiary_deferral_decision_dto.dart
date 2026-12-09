//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_deferral_decision_dto.g.dart';

/// TertiaryDeferralDecisionDto
///
/// Properties:
/// * [organizationId] - School (organization) leaf
/// * [intentId] - Client intent id for idempotent replay
/// * [learnerRef]
/// * [learnerUserId] - Learner principal, for the conflict check
/// * [offeringId]
/// * [policyVersionId] - Exact deferral policy version decided against
/// * [outcome]
/// * [effectiveFrom] - School-local date (YYYY-MM-DD)
/// * [effectiveTo] - School-local date (YYYY-MM-DD); explicit, no default duration
/// * [requestedAt]
/// * [reasonText] - Protected reason; stored apart from the decision
/// * [evidenceRef]
@BuiltValue()
abstract class TertiaryDeferralDecisionDto
    implements
        Built<TertiaryDeferralDecisionDto, TertiaryDeferralDecisionDtoBuilder> {
  /// School (organization) leaf
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Client intent id for idempotent replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'learner_ref')
  String get learnerRef;

  /// Learner principal, for the conflict check
  @BuiltValueField(wireName: r'learner_user_id')
  String? get learnerUserId;

  @BuiltValueField(wireName: r'offering_id')
  String get offeringId;

  /// Exact deferral policy version decided against
  @BuiltValueField(wireName: r'policy_version_id')
  String get policyVersionId;

  @BuiltValueField(wireName: r'outcome')
  TertiaryDeferralDecisionDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  APPROVED,  REFUSED,  };

  /// School-local date (YYYY-MM-DD)
  @BuiltValueField(wireName: r'effective_from')
  String get effectiveFrom;

  /// School-local date (YYYY-MM-DD); explicit, no default duration
  @BuiltValueField(wireName: r'effective_to')
  String get effectiveTo;

  @BuiltValueField(wireName: r'requested_at')
  DateTime get requestedAt;

  /// Protected reason; stored apart from the decision
  @BuiltValueField(wireName: r'reason_text')
  String get reasonText;

  @BuiltValueField(wireName: r'evidence_ref')
  String? get evidenceRef;

  TertiaryDeferralDecisionDto._();

  factory TertiaryDeferralDecisionDto([
    void updates(TertiaryDeferralDecisionDtoBuilder b),
  ]) = _$TertiaryDeferralDecisionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryDeferralDecisionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryDeferralDecisionDto> get serializer =>
      _$TertiaryDeferralDecisionDtoSerializer();
}

class _$TertiaryDeferralDecisionDtoSerializer
    implements PrimitiveSerializer<TertiaryDeferralDecisionDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryDeferralDecisionDto,
    _$TertiaryDeferralDecisionDto,
  ];

  @override
  final String wireName = r'TertiaryDeferralDecisionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryDeferralDecisionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'learner_ref';
    yield serializers.serialize(
      object.learnerRef,
      specifiedType: const FullType(String),
    );
    if (object.learnerUserId != null) {
      yield r'learner_user_id';
      yield serializers.serialize(
        object.learnerUserId,
        specifiedType: const FullType(String),
      );
    }
    yield r'offering_id';
    yield serializers.serialize(
      object.offeringId,
      specifiedType: const FullType(String),
    );
    yield r'policy_version_id';
    yield serializers.serialize(
      object.policyVersionId,
      specifiedType: const FullType(String),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(TertiaryDeferralDecisionDtoOutcomeEnum),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(String),
    );
    yield r'effective_to';
    yield serializers.serialize(
      object.effectiveTo,
      specifiedType: const FullType(String),
    );
    yield r'requested_at';
    yield serializers.serialize(
      object.requestedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'reason_text';
    yield serializers.serialize(
      object.reasonText,
      specifiedType: const FullType(String),
    );
    if (object.evidenceRef != null) {
      yield r'evidence_ref';
      yield serializers.serialize(
        object.evidenceRef,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryDeferralDecisionDto object, {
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
    required TertiaryDeferralDecisionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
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
        case r'learner_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerRef = valueDes;
          break;
        case r'learner_user_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerUserId = valueDes;
          break;
        case r'offering_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.offeringId = valueDes;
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
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryDeferralDecisionDtoOutcomeEnum,
                    ),
                  )
                  as TertiaryDeferralDecisionDtoOutcomeEnum;
          result.outcome = valueDes;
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
        case r'effective_to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.effectiveTo = valueDes;
          break;
        case r'requested_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.requestedAt = valueDes;
          break;
        case r'reason_text':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reasonText = valueDes;
          break;
        case r'evidence_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryDeferralDecisionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryDeferralDecisionDtoBuilder();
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

class TertiaryDeferralDecisionDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'APPROVED')
  static const TertiaryDeferralDecisionDtoOutcomeEnum APPROVED =
      _$tertiaryDeferralDecisionDtoOutcomeEnum_APPROVED;
  @BuiltValueEnumConst(wireName: r'REFUSED')
  static const TertiaryDeferralDecisionDtoOutcomeEnum REFUSED =
      _$tertiaryDeferralDecisionDtoOutcomeEnum_REFUSED;

  static Serializer<TertiaryDeferralDecisionDtoOutcomeEnum> get serializer =>
      _$tertiaryDeferralDecisionDtoOutcomeEnumSerializer;

  const TertiaryDeferralDecisionDtoOutcomeEnum._(String name) : super(name);

  static BuiltSet<TertiaryDeferralDecisionDtoOutcomeEnum> get values =>
      _$tertiaryDeferralDecisionDtoOutcomeEnumValues;
  static TertiaryDeferralDecisionDtoOutcomeEnum valueOf(String name) =>
      _$tertiaryDeferralDecisionDtoOutcomeEnumValueOf(name);
}
