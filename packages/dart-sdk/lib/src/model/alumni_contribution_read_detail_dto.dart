//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/alumni_contribution_acceptance_version_dto.dart';
import 'package:brightpath_api/src/model/alumni_contribution_custody_completion_dto.dart';
import 'package:brightpath_api/src/model/alumni_contribution_instants_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_contribution_read_detail_dto.g.dart';

/// AlumniContributionReadDetailDto
///
/// Properties:
/// * [id]
/// * [family]
/// * [state] - State of the family's own lifecycle
/// * [alumniId]
/// * [relationshipVersionId]
/// * [financeSettlementId] - Exact finance settlement reference; the only money source
/// * [instants]
/// * [restrictedAllocationId] - Restricted-purpose allocation reference (no amount)
/// * [acceptanceVersions] - In-kind only: acceptance versions, newest first, at most 100. Empty for other families.
/// * [acceptanceVersionsTruncated] - True when older acceptance versions were left out
/// * [custodyCompletion] - In-kind only: the evidenced custody completion of the latest completed acceptance; null until evidenced.
/// * [approvedValuationPolicyVersionId] - In-kind only: the approved valuation policy version an acceptance would cite for the record's school; null when none is approved (acceptance is then refused).
@BuiltValue()
abstract class AlumniContributionReadDetailDto
    implements
        Built<
          AlumniContributionReadDetailDto,
          AlumniContributionReadDetailDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'family')
  AlumniContributionReadDetailDtoFamilyEnum get family;
  // enum familyEnum {  finance,  in_kind,  engagement,  LEGACY_UNVERIFIED,  };

  /// State of the family's own lifecycle
  @BuiltValueField(wireName: r'state')
  AlumniContributionReadDetailDtoStateEnum get state;
  // enum stateEnum {  OFFERED,  RECEIVED_SETTLED,  ALLOCATED,  LEGACY_UNVERIFIED,  ACCEPTED,  CUSTODY_CONFIRMED,  CORRECTED,  SCHEDULED,  COMPLETED_EVIDENCED,  };

  @BuiltValueField(wireName: r'alumni_id')
  String get alumniId;

  @BuiltValueField(wireName: r'relationship_version_id')
  String? get relationshipVersionId;

  /// Exact finance settlement reference; the only money source
  @BuiltValueField(wireName: r'finance_settlement_id')
  String? get financeSettlementId;

  @BuiltValueField(wireName: r'instants')
  AlumniContributionInstantsDto get instants;

  /// Restricted-purpose allocation reference (no amount)
  @BuiltValueField(wireName: r'restricted_allocation_id')
  String? get restrictedAllocationId;

  /// In-kind only: acceptance versions, newest first, at most 100. Empty for other families.
  @BuiltValueField(wireName: r'acceptance_versions')
  BuiltList<AlumniContributionAcceptanceVersionDto> get acceptanceVersions;

  /// True when older acceptance versions were left out
  @BuiltValueField(wireName: r'acceptance_versions_truncated')
  bool get acceptanceVersionsTruncated;

  /// In-kind only: the evidenced custody completion of the latest completed acceptance; null until evidenced.
  @BuiltValueField(wireName: r'custody_completion')
  AlumniContributionCustodyCompletionDto? get custodyCompletion;

  /// In-kind only: the approved valuation policy version an acceptance would cite for the record's school; null when none is approved (acceptance is then refused).
  @BuiltValueField(wireName: r'approved_valuation_policy_version_id')
  String? get approvedValuationPolicyVersionId;

  AlumniContributionReadDetailDto._();

  factory AlumniContributionReadDetailDto([
    void updates(AlumniContributionReadDetailDtoBuilder b),
  ]) = _$AlumniContributionReadDetailDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniContributionReadDetailDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniContributionReadDetailDto> get serializer =>
      _$AlumniContributionReadDetailDtoSerializer();
}

class _$AlumniContributionReadDetailDtoSerializer
    implements PrimitiveSerializer<AlumniContributionReadDetailDto> {
  @override
  final Iterable<Type> types = const [
    AlumniContributionReadDetailDto,
    _$AlumniContributionReadDetailDto,
  ];

  @override
  final String wireName = r'AlumniContributionReadDetailDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniContributionReadDetailDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'family';
    yield serializers.serialize(
      object.family,
      specifiedType: const FullType(AlumniContributionReadDetailDtoFamilyEnum),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(AlumniContributionReadDetailDtoStateEnum),
    );
    yield r'alumni_id';
    yield serializers.serialize(
      object.alumniId,
      specifiedType: const FullType(String),
    );
    yield r'relationship_version_id';
    yield object.relationshipVersionId == null
        ? null
        : serializers.serialize(
            object.relationshipVersionId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'finance_settlement_id';
    yield object.financeSettlementId == null
        ? null
        : serializers.serialize(
            object.financeSettlementId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'instants';
    yield serializers.serialize(
      object.instants,
      specifiedType: const FullType(AlumniContributionInstantsDto),
    );
    yield r'restricted_allocation_id';
    yield object.restrictedAllocationId == null
        ? null
        : serializers.serialize(
            object.restrictedAllocationId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'acceptance_versions';
    yield serializers.serialize(
      object.acceptanceVersions,
      specifiedType: const FullType(BuiltList, [
        FullType(AlumniContributionAcceptanceVersionDto),
      ]),
    );
    yield r'acceptance_versions_truncated';
    yield serializers.serialize(
      object.acceptanceVersionsTruncated,
      specifiedType: const FullType(bool),
    );
    yield r'custody_completion';
    yield object.custodyCompletion == null
        ? null
        : serializers.serialize(
            object.custodyCompletion,
            specifiedType: const FullType.nullable(
              AlumniContributionCustodyCompletionDto,
            ),
          );
    yield r'approved_valuation_policy_version_id';
    yield object.approvedValuationPolicyVersionId == null
        ? null
        : serializers.serialize(
            object.approvedValuationPolicyVersionId,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniContributionReadDetailDto object, {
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
    required AlumniContributionReadDetailDtoBuilder result,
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
        case r'family':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniContributionReadDetailDtoFamilyEnum,
                    ),
                  )
                  as AlumniContributionReadDetailDtoFamilyEnum;
          result.family = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniContributionReadDetailDtoStateEnum,
                    ),
                  )
                  as AlumniContributionReadDetailDtoStateEnum;
          result.state = valueDes;
          break;
        case r'alumni_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.alumniId = valueDes;
          break;
        case r'relationship_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.relationshipVersionId = valueDes;
          break;
        case r'finance_settlement_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.financeSettlementId = valueDes;
          break;
        case r'instants':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniContributionInstantsDto,
                    ),
                  )
                  as AlumniContributionInstantsDto;
          result.instants.replace(valueDes);
          break;
        case r'restricted_allocation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.restrictedAllocationId = valueDes;
          break;
        case r'acceptance_versions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AlumniContributionAcceptanceVersionDto),
                    ]),
                  )
                  as BuiltList<AlumniContributionAcceptanceVersionDto>;
          result.acceptanceVersions.replace(valueDes);
          break;
        case r'acceptance_versions_truncated':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.acceptanceVersionsTruncated = valueDes;
          break;
        case r'custody_completion':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      AlumniContributionCustodyCompletionDto,
                    ),
                  )
                  as AlumniContributionCustodyCompletionDto?;
          if (valueDes == null) continue;
          result.custodyCompletion.replace(valueDes);
          break;
        case r'approved_valuation_policy_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.approvedValuationPolicyVersionId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniContributionReadDetailDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniContributionReadDetailDtoBuilder();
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

class AlumniContributionReadDetailDtoFamilyEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'finance')
  static const AlumniContributionReadDetailDtoFamilyEnum finance =
      _$alumniContributionReadDetailDtoFamilyEnum_finance;
  @BuiltValueEnumConst(wireName: r'in_kind')
  static const AlumniContributionReadDetailDtoFamilyEnum inKind =
      _$alumniContributionReadDetailDtoFamilyEnum_inKind;
  @BuiltValueEnumConst(wireName: r'engagement')
  static const AlumniContributionReadDetailDtoFamilyEnum engagement =
      _$alumniContributionReadDetailDtoFamilyEnum_engagement;
  @BuiltValueEnumConst(wireName: r'LEGACY_UNVERIFIED')
  static const AlumniContributionReadDetailDtoFamilyEnum LEGACY_UNVERIFIED =
      _$alumniContributionReadDetailDtoFamilyEnum_LEGACY_UNVERIFIED;

  static Serializer<AlumniContributionReadDetailDtoFamilyEnum> get serializer =>
      _$alumniContributionReadDetailDtoFamilyEnumSerializer;

  const AlumniContributionReadDetailDtoFamilyEnum._(String name) : super(name);

  static BuiltSet<AlumniContributionReadDetailDtoFamilyEnum> get values =>
      _$alumniContributionReadDetailDtoFamilyEnumValues;
  static AlumniContributionReadDetailDtoFamilyEnum valueOf(String name) =>
      _$alumniContributionReadDetailDtoFamilyEnumValueOf(name);
}

class AlumniContributionReadDetailDtoStateEnum extends EnumClass {
  /// State of the family's own lifecycle
  @BuiltValueEnumConst(wireName: r'OFFERED')
  static const AlumniContributionReadDetailDtoStateEnum OFFERED =
      _$alumniContributionReadDetailDtoStateEnum_OFFERED;

  /// State of the family's own lifecycle
  @BuiltValueEnumConst(wireName: r'RECEIVED_SETTLED')
  static const AlumniContributionReadDetailDtoStateEnum RECEIVED_SETTLED =
      _$alumniContributionReadDetailDtoStateEnum_RECEIVED_SETTLED;

  /// State of the family's own lifecycle
  @BuiltValueEnumConst(wireName: r'ALLOCATED')
  static const AlumniContributionReadDetailDtoStateEnum ALLOCATED =
      _$alumniContributionReadDetailDtoStateEnum_ALLOCATED;

  /// State of the family's own lifecycle
  @BuiltValueEnumConst(wireName: r'LEGACY_UNVERIFIED')
  static const AlumniContributionReadDetailDtoStateEnum LEGACY_UNVERIFIED =
      _$alumniContributionReadDetailDtoStateEnum_LEGACY_UNVERIFIED;

  /// State of the family's own lifecycle
  @BuiltValueEnumConst(wireName: r'ACCEPTED')
  static const AlumniContributionReadDetailDtoStateEnum ACCEPTED =
      _$alumniContributionReadDetailDtoStateEnum_ACCEPTED;

  /// State of the family's own lifecycle
  @BuiltValueEnumConst(wireName: r'CUSTODY_CONFIRMED')
  static const AlumniContributionReadDetailDtoStateEnum CUSTODY_CONFIRMED =
      _$alumniContributionReadDetailDtoStateEnum_CUSTODY_CONFIRMED;

  /// State of the family's own lifecycle
  @BuiltValueEnumConst(wireName: r'CORRECTED')
  static const AlumniContributionReadDetailDtoStateEnum CORRECTED =
      _$alumniContributionReadDetailDtoStateEnum_CORRECTED;

  /// State of the family's own lifecycle
  @BuiltValueEnumConst(wireName: r'SCHEDULED')
  static const AlumniContributionReadDetailDtoStateEnum SCHEDULED =
      _$alumniContributionReadDetailDtoStateEnum_SCHEDULED;

  /// State of the family's own lifecycle
  @BuiltValueEnumConst(wireName: r'COMPLETED_EVIDENCED')
  static const AlumniContributionReadDetailDtoStateEnum COMPLETED_EVIDENCED =
      _$alumniContributionReadDetailDtoStateEnum_COMPLETED_EVIDENCED;

  static Serializer<AlumniContributionReadDetailDtoStateEnum> get serializer =>
      _$alumniContributionReadDetailDtoStateEnumSerializer;

  const AlumniContributionReadDetailDtoStateEnum._(String name) : super(name);

  static BuiltSet<AlumniContributionReadDetailDtoStateEnum> get values =>
      _$alumniContributionReadDetailDtoStateEnumValues;
  static AlumniContributionReadDetailDtoStateEnum valueOf(String name) =>
      _$alumniContributionReadDetailDtoStateEnumValueOf(name);
}
