//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'learner_membership_correction_dto.g.dart';

/// LearnerMembershipCorrectionDto
///
/// Properties:
/// * [kind]
/// * [outcome]
/// * [reason]
/// * [replacementDecisionId] - A later decision that carries the corrected outcome
/// * [intentId]
@BuiltValue()
abstract class LearnerMembershipCorrectionDto
    implements
        Built<
          LearnerMembershipCorrectionDto,
          LearnerMembershipCorrectionDtoBuilder
        > {
  @BuiltValueField(wireName: r'kind')
  LearnerMembershipCorrectionDtoKindEnum get kind;
  // enum kindEnum {  correction,  appeal_outcome,  };

  @BuiltValueField(wireName: r'outcome')
  LearnerMembershipCorrectionDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  upheld,  revoked,  amended,  };

  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// A later decision that carries the corrected outcome
  @BuiltValueField(wireName: r'replacement_decision_id')
  String? get replacementDecisionId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  LearnerMembershipCorrectionDto._();

  factory LearnerMembershipCorrectionDto([
    void updates(LearnerMembershipCorrectionDtoBuilder b),
  ]) = _$LearnerMembershipCorrectionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LearnerMembershipCorrectionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LearnerMembershipCorrectionDto> get serializer =>
      _$LearnerMembershipCorrectionDtoSerializer();
}

class _$LearnerMembershipCorrectionDtoSerializer
    implements PrimitiveSerializer<LearnerMembershipCorrectionDto> {
  @override
  final Iterable<Type> types = const [
    LearnerMembershipCorrectionDto,
    _$LearnerMembershipCorrectionDto,
  ];

  @override
  final String wireName = r'LearnerMembershipCorrectionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LearnerMembershipCorrectionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(LearnerMembershipCorrectionDtoKindEnum),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(LearnerMembershipCorrectionDtoOutcomeEnum),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    if (object.replacementDecisionId != null) {
      yield r'replacement_decision_id';
      yield serializers.serialize(
        object.replacementDecisionId,
        specifiedType: const FullType(String),
      );
    }
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LearnerMembershipCorrectionDto object, {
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
    required LearnerMembershipCorrectionDtoBuilder result,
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
                      LearnerMembershipCorrectionDtoKindEnum,
                    ),
                  )
                  as LearnerMembershipCorrectionDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LearnerMembershipCorrectionDtoOutcomeEnum,
                    ),
                  )
                  as LearnerMembershipCorrectionDtoOutcomeEnum;
          result.outcome = valueDes;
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
        case r'replacement_decision_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.replacementDecisionId = valueDes;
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
  LearnerMembershipCorrectionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LearnerMembershipCorrectionDtoBuilder();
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

class LearnerMembershipCorrectionDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'correction')
  static const LearnerMembershipCorrectionDtoKindEnum correction =
      _$learnerMembershipCorrectionDtoKindEnum_correction;
  @BuiltValueEnumConst(wireName: r'appeal_outcome')
  static const LearnerMembershipCorrectionDtoKindEnum appealOutcome =
      _$learnerMembershipCorrectionDtoKindEnum_appealOutcome;

  static Serializer<LearnerMembershipCorrectionDtoKindEnum> get serializer =>
      _$learnerMembershipCorrectionDtoKindEnumSerializer;

  const LearnerMembershipCorrectionDtoKindEnum._(String name) : super(name);

  static BuiltSet<LearnerMembershipCorrectionDtoKindEnum> get values =>
      _$learnerMembershipCorrectionDtoKindEnumValues;
  static LearnerMembershipCorrectionDtoKindEnum valueOf(String name) =>
      _$learnerMembershipCorrectionDtoKindEnumValueOf(name);
}

class LearnerMembershipCorrectionDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'upheld')
  static const LearnerMembershipCorrectionDtoOutcomeEnum upheld =
      _$learnerMembershipCorrectionDtoOutcomeEnum_upheld;
  @BuiltValueEnumConst(wireName: r'revoked')
  static const LearnerMembershipCorrectionDtoOutcomeEnum revoked =
      _$learnerMembershipCorrectionDtoOutcomeEnum_revoked;
  @BuiltValueEnumConst(wireName: r'amended')
  static const LearnerMembershipCorrectionDtoOutcomeEnum amended =
      _$learnerMembershipCorrectionDtoOutcomeEnum_amended;

  static Serializer<LearnerMembershipCorrectionDtoOutcomeEnum> get serializer =>
      _$learnerMembershipCorrectionDtoOutcomeEnumSerializer;

  const LearnerMembershipCorrectionDtoOutcomeEnum._(String name) : super(name);

  static BuiltSet<LearnerMembershipCorrectionDtoOutcomeEnum> get values =>
      _$learnerMembershipCorrectionDtoOutcomeEnumValues;
  static LearnerMembershipCorrectionDtoOutcomeEnum valueOf(String name) =>
      _$learnerMembershipCorrectionDtoOutcomeEnumValueOf(name);
}
