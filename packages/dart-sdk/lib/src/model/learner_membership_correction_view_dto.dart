//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'learner_membership_correction_view_dto.g.dart';

/// LearnerMembershipCorrectionViewDto
///
/// Properties:
/// * [id]
/// * [decisionId]
/// * [kind]
/// * [outcome]
/// * [replacementDecisionId]
/// * [intentId]
/// * [createdAt]
@BuiltValue()
abstract class LearnerMembershipCorrectionViewDto
    implements
        Built<
          LearnerMembershipCorrectionViewDto,
          LearnerMembershipCorrectionViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'decision_id')
  String get decisionId;

  @BuiltValueField(wireName: r'kind')
  LearnerMembershipCorrectionViewDtoKindEnum get kind;
  // enum kindEnum {  correction,  appeal_outcome,  };

  @BuiltValueField(wireName: r'outcome')
  LearnerMembershipCorrectionViewDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  upheld,  revoked,  amended,  };

  @BuiltValueField(wireName: r'replacement_decision_id')
  String? get replacementDecisionId;

  @BuiltValueField(wireName: r'intent_id')
  String? get intentId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  LearnerMembershipCorrectionViewDto._();

  factory LearnerMembershipCorrectionViewDto([
    void updates(LearnerMembershipCorrectionViewDtoBuilder b),
  ]) = _$LearnerMembershipCorrectionViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LearnerMembershipCorrectionViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LearnerMembershipCorrectionViewDto> get serializer =>
      _$LearnerMembershipCorrectionViewDtoSerializer();
}

class _$LearnerMembershipCorrectionViewDtoSerializer
    implements PrimitiveSerializer<LearnerMembershipCorrectionViewDto> {
  @override
  final Iterable<Type> types = const [
    LearnerMembershipCorrectionViewDto,
    _$LearnerMembershipCorrectionViewDto,
  ];

  @override
  final String wireName = r'LearnerMembershipCorrectionViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LearnerMembershipCorrectionViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'decision_id';
    yield serializers.serialize(
      object.decisionId,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(LearnerMembershipCorrectionViewDtoKindEnum),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(
        LearnerMembershipCorrectionViewDtoOutcomeEnum,
      ),
    );
    yield r'replacement_decision_id';
    yield object.replacementDecisionId == null
        ? null
        : serializers.serialize(
            object.replacementDecisionId,
            specifiedType: const FullType.nullable(String),
          );
    if (object.intentId != null) {
      yield r'intent_id';
      yield serializers.serialize(
        object.intentId,
        specifiedType: const FullType(String),
      );
    }
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LearnerMembershipCorrectionViewDto object, {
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
    required LearnerMembershipCorrectionViewDtoBuilder result,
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
        case r'decision_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.decisionId = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LearnerMembershipCorrectionViewDtoKindEnum,
                    ),
                  )
                  as LearnerMembershipCorrectionViewDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LearnerMembershipCorrectionViewDtoOutcomeEnum,
                    ),
                  )
                  as LearnerMembershipCorrectionViewDtoOutcomeEnum;
          result.outcome = valueDes;
          break;
        case r'replacement_decision_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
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
  LearnerMembershipCorrectionViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LearnerMembershipCorrectionViewDtoBuilder();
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

class LearnerMembershipCorrectionViewDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'correction')
  static const LearnerMembershipCorrectionViewDtoKindEnum correction =
      _$learnerMembershipCorrectionViewDtoKindEnum_correction;
  @BuiltValueEnumConst(wireName: r'appeal_outcome')
  static const LearnerMembershipCorrectionViewDtoKindEnum appealOutcome =
      _$learnerMembershipCorrectionViewDtoKindEnum_appealOutcome;

  static Serializer<LearnerMembershipCorrectionViewDtoKindEnum>
  get serializer => _$learnerMembershipCorrectionViewDtoKindEnumSerializer;

  const LearnerMembershipCorrectionViewDtoKindEnum._(String name) : super(name);

  static BuiltSet<LearnerMembershipCorrectionViewDtoKindEnum> get values =>
      _$learnerMembershipCorrectionViewDtoKindEnumValues;
  static LearnerMembershipCorrectionViewDtoKindEnum valueOf(String name) =>
      _$learnerMembershipCorrectionViewDtoKindEnumValueOf(name);
}

class LearnerMembershipCorrectionViewDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'upheld')
  static const LearnerMembershipCorrectionViewDtoOutcomeEnum upheld =
      _$learnerMembershipCorrectionViewDtoOutcomeEnum_upheld;
  @BuiltValueEnumConst(wireName: r'revoked')
  static const LearnerMembershipCorrectionViewDtoOutcomeEnum revoked =
      _$learnerMembershipCorrectionViewDtoOutcomeEnum_revoked;
  @BuiltValueEnumConst(wireName: r'amended')
  static const LearnerMembershipCorrectionViewDtoOutcomeEnum amended =
      _$learnerMembershipCorrectionViewDtoOutcomeEnum_amended;

  static Serializer<LearnerMembershipCorrectionViewDtoOutcomeEnum>
  get serializer => _$learnerMembershipCorrectionViewDtoOutcomeEnumSerializer;

  const LearnerMembershipCorrectionViewDtoOutcomeEnum._(String name)
    : super(name);

  static BuiltSet<LearnerMembershipCorrectionViewDtoOutcomeEnum> get values =>
      _$learnerMembershipCorrectionViewDtoOutcomeEnumValues;
  static LearnerMembershipCorrectionViewDtoOutcomeEnum valueOf(String name) =>
      _$learnerMembershipCorrectionViewDtoOutcomeEnumValueOf(name);
}
