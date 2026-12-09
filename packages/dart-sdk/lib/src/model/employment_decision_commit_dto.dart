//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/employment_decision_review_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_decision_commit_dto.g.dart';

/// EmploymentDecisionCommitDto
///
/// Properties:
/// * [intentId] - Client-generated intent id; a replay returns the same decision
/// * [decisionKind]
/// * [findingId] - Finding the sanction or dismissal rests on
/// * [redundancyProposalId] - Redundancy proposal a redundancy decision rests on
/// * [jurisdiction] - Jurisdiction of the decision policy, e.g. KE or NG-LA
/// * [reasonsRef] - Reference to the written reasons (no reasons text)
/// * [effectiveAt] - When the decision takes effect (ISO 8601 timestamp)
/// * [reviews]
@BuiltValue()
abstract class EmploymentDecisionCommitDto
    implements
        Built<EmploymentDecisionCommitDto, EmploymentDecisionCommitDtoBuilder> {
  /// Client-generated intent id; a replay returns the same decision
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'decision_kind')
  EmploymentDecisionCommitDtoDecisionKindEnum get decisionKind;
  // enum decisionKindEnum {  sanction,  dismissal,  redundancy,  };

  /// Finding the sanction or dismissal rests on
  @BuiltValueField(wireName: r'finding_id')
  String? get findingId;

  /// Redundancy proposal a redundancy decision rests on
  @BuiltValueField(wireName: r'redundancy_proposal_id')
  String? get redundancyProposalId;

  /// Jurisdiction of the decision policy, e.g. KE or NG-LA
  @BuiltValueField(wireName: r'jurisdiction')
  String get jurisdiction;

  /// Reference to the written reasons (no reasons text)
  @BuiltValueField(wireName: r'reasons_ref')
  String get reasonsRef;

  /// When the decision takes effect (ISO 8601 timestamp)
  @BuiltValueField(wireName: r'effective_at')
  String get effectiveAt;

  @BuiltValueField(wireName: r'reviews')
  BuiltList<EmploymentDecisionReviewDto>? get reviews;

  EmploymentDecisionCommitDto._();

  factory EmploymentDecisionCommitDto([
    void updates(EmploymentDecisionCommitDtoBuilder b),
  ]) = _$EmploymentDecisionCommitDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentDecisionCommitDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentDecisionCommitDto> get serializer =>
      _$EmploymentDecisionCommitDtoSerializer();
}

class _$EmploymentDecisionCommitDtoSerializer
    implements PrimitiveSerializer<EmploymentDecisionCommitDto> {
  @override
  final Iterable<Type> types = const [
    EmploymentDecisionCommitDto,
    _$EmploymentDecisionCommitDto,
  ];

  @override
  final String wireName = r'EmploymentDecisionCommitDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentDecisionCommitDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'decision_kind';
    yield serializers.serialize(
      object.decisionKind,
      specifiedType: const FullType(
        EmploymentDecisionCommitDtoDecisionKindEnum,
      ),
    );
    if (object.findingId != null) {
      yield r'finding_id';
      yield serializers.serialize(
        object.findingId,
        specifiedType: const FullType(String),
      );
    }
    if (object.redundancyProposalId != null) {
      yield r'redundancy_proposal_id';
      yield serializers.serialize(
        object.redundancyProposalId,
        specifiedType: const FullType(String),
      );
    }
    yield r'jurisdiction';
    yield serializers.serialize(
      object.jurisdiction,
      specifiedType: const FullType(String),
    );
    yield r'reasons_ref';
    yield serializers.serialize(
      object.reasonsRef,
      specifiedType: const FullType(String),
    );
    yield r'effective_at';
    yield serializers.serialize(
      object.effectiveAt,
      specifiedType: const FullType(String),
    );
    if (object.reviews != null) {
      yield r'reviews';
      yield serializers.serialize(
        object.reviews,
        specifiedType: const FullType(BuiltList, [
          FullType(EmploymentDecisionReviewDto),
        ]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentDecisionCommitDto object, {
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
    required EmploymentDecisionCommitDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'decision_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      EmploymentDecisionCommitDtoDecisionKindEnum,
                    ),
                  )
                  as EmploymentDecisionCommitDtoDecisionKindEnum;
          result.decisionKind = valueDes;
          break;
        case r'finding_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.findingId = valueDes;
          break;
        case r'redundancy_proposal_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.redundancyProposalId = valueDes;
          break;
        case r'jurisdiction':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.jurisdiction = valueDes;
          break;
        case r'reasons_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reasonsRef = valueDes;
          break;
        case r'effective_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.effectiveAt = valueDes;
          break;
        case r'reviews':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(EmploymentDecisionReviewDto),
                    ]),
                  )
                  as BuiltList<EmploymentDecisionReviewDto>;
          result.reviews.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmploymentDecisionCommitDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentDecisionCommitDtoBuilder();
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

class EmploymentDecisionCommitDtoDecisionKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'sanction')
  static const EmploymentDecisionCommitDtoDecisionKindEnum sanction =
      _$employmentDecisionCommitDtoDecisionKindEnum_sanction;
  @BuiltValueEnumConst(wireName: r'dismissal')
  static const EmploymentDecisionCommitDtoDecisionKindEnum dismissal =
      _$employmentDecisionCommitDtoDecisionKindEnum_dismissal;
  @BuiltValueEnumConst(wireName: r'redundancy')
  static const EmploymentDecisionCommitDtoDecisionKindEnum redundancy =
      _$employmentDecisionCommitDtoDecisionKindEnum_redundancy;

  static Serializer<EmploymentDecisionCommitDtoDecisionKindEnum>
  get serializer => _$employmentDecisionCommitDtoDecisionKindEnumSerializer;

  const EmploymentDecisionCommitDtoDecisionKindEnum._(String name)
    : super(name);

  static BuiltSet<EmploymentDecisionCommitDtoDecisionKindEnum> get values =>
      _$employmentDecisionCommitDtoDecisionKindEnumValues;
  static EmploymentDecisionCommitDtoDecisionKindEnum valueOf(String name) =>
      _$employmentDecisionCommitDtoDecisionKindEnumValueOf(name);
}
