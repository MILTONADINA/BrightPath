//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_record_decision_dto.g.dart';

/// TertiaryRecordDecisionDto
///
/// Properties:
/// * [organizationId] - School (organization) leaf
/// * [intentId] - Client intent id for idempotent replay
/// * [baseVersion] - Case version the reviewer decided against
/// * [outcome]
/// * [reason]
/// * [criteriaVersionId] - Exact programme criteria (policy) version decided against
/// * [reviewedEvidenceIds] - Evidence items the reviewer actually reviewed
/// * [assessmentScore] - Never decides anything; a decision resting on it alone is refused
@BuiltValue()
abstract class TertiaryRecordDecisionDto
    implements
        Built<TertiaryRecordDecisionDto, TertiaryRecordDecisionDtoBuilder> {
  /// School (organization) leaf
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Client intent id for idempotent replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Case version the reviewer decided against
  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  @BuiltValueField(wireName: r'outcome')
  TertiaryRecordDecisionDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  OFFER,  REFUSE,  REQUEST_EVIDENCE,  WAITLIST,  };

  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Exact programme criteria (policy) version decided against
  @BuiltValueField(wireName: r'criteria_version_id')
  String get criteriaVersionId;

  /// Evidence items the reviewer actually reviewed
  @BuiltValueField(wireName: r'reviewed_evidence_ids')
  BuiltList<String> get reviewedEvidenceIds;

  /// Never decides anything; a decision resting on it alone is refused
  @BuiltValueField(wireName: r'assessment_score')
  num? get assessmentScore;

  TertiaryRecordDecisionDto._();

  factory TertiaryRecordDecisionDto([
    void updates(TertiaryRecordDecisionDtoBuilder b),
  ]) = _$TertiaryRecordDecisionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryRecordDecisionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryRecordDecisionDto> get serializer =>
      _$TertiaryRecordDecisionDtoSerializer();
}

class _$TertiaryRecordDecisionDtoSerializer
    implements PrimitiveSerializer<TertiaryRecordDecisionDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryRecordDecisionDto,
    _$TertiaryRecordDecisionDto,
  ];

  @override
  final String wireName = r'TertiaryRecordDecisionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryRecordDecisionDto object, {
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
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(TertiaryRecordDecisionDtoOutcomeEnum),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'criteria_version_id';
    yield serializers.serialize(
      object.criteriaVersionId,
      specifiedType: const FullType(String),
    );
    yield r'reviewed_evidence_ids';
    yield serializers.serialize(
      object.reviewedEvidenceIds,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    if (object.assessmentScore != null) {
      yield r'assessment_score';
      yield serializers.serialize(
        object.assessmentScore,
        specifiedType: const FullType(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryRecordDecisionDto object, {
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
    required TertiaryRecordDecisionDtoBuilder result,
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
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
          break;
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryRecordDecisionDtoOutcomeEnum,
                    ),
                  )
                  as TertiaryRecordDecisionDtoOutcomeEnum;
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
        case r'criteria_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.criteriaVersionId = valueDes;
          break;
        case r'reviewed_evidence_ids':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.reviewedEvidenceIds.replace(valueDes);
          break;
        case r'assessment_score':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.assessmentScore = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryRecordDecisionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryRecordDecisionDtoBuilder();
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

class TertiaryRecordDecisionDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'OFFER')
  static const TertiaryRecordDecisionDtoOutcomeEnum OFFER =
      _$tertiaryRecordDecisionDtoOutcomeEnum_OFFER;
  @BuiltValueEnumConst(wireName: r'REFUSE')
  static const TertiaryRecordDecisionDtoOutcomeEnum REFUSE =
      _$tertiaryRecordDecisionDtoOutcomeEnum_REFUSE;
  @BuiltValueEnumConst(wireName: r'REQUEST_EVIDENCE')
  static const TertiaryRecordDecisionDtoOutcomeEnum REQUEST_EVIDENCE =
      _$tertiaryRecordDecisionDtoOutcomeEnum_REQUEST_EVIDENCE;
  @BuiltValueEnumConst(wireName: r'WAITLIST')
  static const TertiaryRecordDecisionDtoOutcomeEnum WAITLIST =
      _$tertiaryRecordDecisionDtoOutcomeEnum_WAITLIST;

  static Serializer<TertiaryRecordDecisionDtoOutcomeEnum> get serializer =>
      _$tertiaryRecordDecisionDtoOutcomeEnumSerializer;

  const TertiaryRecordDecisionDtoOutcomeEnum._(String name) : super(name);

  static BuiltSet<TertiaryRecordDecisionDtoOutcomeEnum> get values =>
      _$tertiaryRecordDecisionDtoOutcomeEnumValues;
  static TertiaryRecordDecisionDtoOutcomeEnum valueOf(String name) =>
      _$tertiaryRecordDecisionDtoOutcomeEnumValueOf(name);
}
