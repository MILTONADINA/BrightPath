//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'award_rule_version_response_dto.g.dart';

/// AwardRuleVersionResponseDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [intentId]
/// * [awardCode]
/// * [ruleVersionNo]
/// * [eligibility]
/// * [exclusions]
/// * [ties]
/// * [correction]
/// * [consent]
/// * [audience]
/// * [publication]
/// * [approvedBy]
/// * [approvedAt]
@BuiltValue()
abstract class AwardRuleVersionResponseDto
    implements
        Built<AwardRuleVersionResponseDto, AwardRuleVersionResponseDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'award_code')
  String get awardCode;

  @BuiltValueField(wireName: r'rule_version_no')
  num get ruleVersionNo;

  @BuiltValueField(wireName: r'eligibility')
  AwardRuleVersionResponseDtoEligibilityEnum get eligibility;
  // enum eligibilityEnum {  approved_award_decision,  };

  @BuiltValueField(wireName: r'exclusions')
  AwardRuleVersionResponseDtoExclusionsEnum get exclusions;
  // enum exclusionsEnum {  withdrawn_or_pending,  };

  @BuiltValueField(wireName: r'ties')
  AwardRuleVersionResponseDtoTiesEnum get ties;
  // enum tiesEnum {  not_ranked,  };

  @BuiltValueField(wireName: r'correction')
  AwardRuleVersionResponseDtoCorrectionEnum get correction;
  // enum correctionEnum {  linked_correction,  };

  @BuiltValueField(wireName: r'consent')
  AwardRuleVersionResponseDtoConsentEnum get consent;
  // enum consentEnum {  granted_required,  };

  @BuiltValueField(wireName: r'audience')
  AwardRuleVersionResponseDtoAudienceEnum get audience;
  // enum audienceEnum {  issuer_transcript,  };

  @BuiltValueField(wireName: r'publication')
  AwardRuleVersionResponseDtoPublicationEnum get publication;
  // enum publicationEnum {  on_approved_decision,  };

  @BuiltValueField(wireName: r'approved_by')
  String get approvedBy;

  @BuiltValueField(wireName: r'approved_at')
  DateTime get approvedAt;

  AwardRuleVersionResponseDto._();

  factory AwardRuleVersionResponseDto([
    void updates(AwardRuleVersionResponseDtoBuilder b),
  ]) = _$AwardRuleVersionResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AwardRuleVersionResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AwardRuleVersionResponseDto> get serializer =>
      _$AwardRuleVersionResponseDtoSerializer();
}

class _$AwardRuleVersionResponseDtoSerializer
    implements PrimitiveSerializer<AwardRuleVersionResponseDto> {
  @override
  final Iterable<Type> types = const [
    AwardRuleVersionResponseDto,
    _$AwardRuleVersionResponseDto,
  ];

  @override
  final String wireName = r'AwardRuleVersionResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AwardRuleVersionResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'award_code';
    yield serializers.serialize(
      object.awardCode,
      specifiedType: const FullType(String),
    );
    yield r'rule_version_no';
    yield serializers.serialize(
      object.ruleVersionNo,
      specifiedType: const FullType(num),
    );
    yield r'eligibility';
    yield serializers.serialize(
      object.eligibility,
      specifiedType: const FullType(AwardRuleVersionResponseDtoEligibilityEnum),
    );
    yield r'exclusions';
    yield serializers.serialize(
      object.exclusions,
      specifiedType: const FullType(AwardRuleVersionResponseDtoExclusionsEnum),
    );
    yield r'ties';
    yield serializers.serialize(
      object.ties,
      specifiedType: const FullType(AwardRuleVersionResponseDtoTiesEnum),
    );
    yield r'correction';
    yield serializers.serialize(
      object.correction,
      specifiedType: const FullType(AwardRuleVersionResponseDtoCorrectionEnum),
    );
    yield r'consent';
    yield serializers.serialize(
      object.consent,
      specifiedType: const FullType(AwardRuleVersionResponseDtoConsentEnum),
    );
    yield r'audience';
    yield serializers.serialize(
      object.audience,
      specifiedType: const FullType(AwardRuleVersionResponseDtoAudienceEnum),
    );
    yield r'publication';
    yield serializers.serialize(
      object.publication,
      specifiedType: const FullType(AwardRuleVersionResponseDtoPublicationEnum),
    );
    yield r'approved_by';
    yield serializers.serialize(
      object.approvedBy,
      specifiedType: const FullType(String),
    );
    yield r'approved_at';
    yield serializers.serialize(
      object.approvedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AwardRuleVersionResponseDto object, {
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
    required AwardRuleVersionResponseDtoBuilder result,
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
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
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
        case r'award_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.awardCode = valueDes;
          break;
        case r'rule_version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.ruleVersionNo = valueDes;
          break;
        case r'eligibility':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AwardRuleVersionResponseDtoEligibilityEnum,
                    ),
                  )
                  as AwardRuleVersionResponseDtoEligibilityEnum;
          result.eligibility = valueDes;
          break;
        case r'exclusions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AwardRuleVersionResponseDtoExclusionsEnum,
                    ),
                  )
                  as AwardRuleVersionResponseDtoExclusionsEnum;
          result.exclusions = valueDes;
          break;
        case r'ties':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AwardRuleVersionResponseDtoTiesEnum,
                    ),
                  )
                  as AwardRuleVersionResponseDtoTiesEnum;
          result.ties = valueDes;
          break;
        case r'correction':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AwardRuleVersionResponseDtoCorrectionEnum,
                    ),
                  )
                  as AwardRuleVersionResponseDtoCorrectionEnum;
          result.correction = valueDes;
          break;
        case r'consent':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AwardRuleVersionResponseDtoConsentEnum,
                    ),
                  )
                  as AwardRuleVersionResponseDtoConsentEnum;
          result.consent = valueDes;
          break;
        case r'audience':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AwardRuleVersionResponseDtoAudienceEnum,
                    ),
                  )
                  as AwardRuleVersionResponseDtoAudienceEnum;
          result.audience = valueDes;
          break;
        case r'publication':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AwardRuleVersionResponseDtoPublicationEnum,
                    ),
                  )
                  as AwardRuleVersionResponseDtoPublicationEnum;
          result.publication = valueDes;
          break;
        case r'approved_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.approvedBy = valueDes;
          break;
        case r'approved_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.approvedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AwardRuleVersionResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AwardRuleVersionResponseDtoBuilder();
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

class AwardRuleVersionResponseDtoEligibilityEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'approved_award_decision')
  static const AwardRuleVersionResponseDtoEligibilityEnum
  approvedAwardDecision =
      _$awardRuleVersionResponseDtoEligibilityEnum_approvedAwardDecision;

  static Serializer<AwardRuleVersionResponseDtoEligibilityEnum>
  get serializer => _$awardRuleVersionResponseDtoEligibilityEnumSerializer;

  const AwardRuleVersionResponseDtoEligibilityEnum._(String name) : super(name);

  static BuiltSet<AwardRuleVersionResponseDtoEligibilityEnum> get values =>
      _$awardRuleVersionResponseDtoEligibilityEnumValues;
  static AwardRuleVersionResponseDtoEligibilityEnum valueOf(String name) =>
      _$awardRuleVersionResponseDtoEligibilityEnumValueOf(name);
}

class AwardRuleVersionResponseDtoExclusionsEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'withdrawn_or_pending')
  static const AwardRuleVersionResponseDtoExclusionsEnum withdrawnOrPending =
      _$awardRuleVersionResponseDtoExclusionsEnum_withdrawnOrPending;

  static Serializer<AwardRuleVersionResponseDtoExclusionsEnum> get serializer =>
      _$awardRuleVersionResponseDtoExclusionsEnumSerializer;

  const AwardRuleVersionResponseDtoExclusionsEnum._(String name) : super(name);

  static BuiltSet<AwardRuleVersionResponseDtoExclusionsEnum> get values =>
      _$awardRuleVersionResponseDtoExclusionsEnumValues;
  static AwardRuleVersionResponseDtoExclusionsEnum valueOf(String name) =>
      _$awardRuleVersionResponseDtoExclusionsEnumValueOf(name);
}

class AwardRuleVersionResponseDtoTiesEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'not_ranked')
  static const AwardRuleVersionResponseDtoTiesEnum notRanked =
      _$awardRuleVersionResponseDtoTiesEnum_notRanked;

  static Serializer<AwardRuleVersionResponseDtoTiesEnum> get serializer =>
      _$awardRuleVersionResponseDtoTiesEnumSerializer;

  const AwardRuleVersionResponseDtoTiesEnum._(String name) : super(name);

  static BuiltSet<AwardRuleVersionResponseDtoTiesEnum> get values =>
      _$awardRuleVersionResponseDtoTiesEnumValues;
  static AwardRuleVersionResponseDtoTiesEnum valueOf(String name) =>
      _$awardRuleVersionResponseDtoTiesEnumValueOf(name);
}

class AwardRuleVersionResponseDtoCorrectionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'linked_correction')
  static const AwardRuleVersionResponseDtoCorrectionEnum linkedCorrection =
      _$awardRuleVersionResponseDtoCorrectionEnum_linkedCorrection;

  static Serializer<AwardRuleVersionResponseDtoCorrectionEnum> get serializer =>
      _$awardRuleVersionResponseDtoCorrectionEnumSerializer;

  const AwardRuleVersionResponseDtoCorrectionEnum._(String name) : super(name);

  static BuiltSet<AwardRuleVersionResponseDtoCorrectionEnum> get values =>
      _$awardRuleVersionResponseDtoCorrectionEnumValues;
  static AwardRuleVersionResponseDtoCorrectionEnum valueOf(String name) =>
      _$awardRuleVersionResponseDtoCorrectionEnumValueOf(name);
}

class AwardRuleVersionResponseDtoConsentEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'granted_required')
  static const AwardRuleVersionResponseDtoConsentEnum grantedRequired =
      _$awardRuleVersionResponseDtoConsentEnum_grantedRequired;

  static Serializer<AwardRuleVersionResponseDtoConsentEnum> get serializer =>
      _$awardRuleVersionResponseDtoConsentEnumSerializer;

  const AwardRuleVersionResponseDtoConsentEnum._(String name) : super(name);

  static BuiltSet<AwardRuleVersionResponseDtoConsentEnum> get values =>
      _$awardRuleVersionResponseDtoConsentEnumValues;
  static AwardRuleVersionResponseDtoConsentEnum valueOf(String name) =>
      _$awardRuleVersionResponseDtoConsentEnumValueOf(name);
}

class AwardRuleVersionResponseDtoAudienceEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'issuer_transcript')
  static const AwardRuleVersionResponseDtoAudienceEnum issuerTranscript =
      _$awardRuleVersionResponseDtoAudienceEnum_issuerTranscript;

  static Serializer<AwardRuleVersionResponseDtoAudienceEnum> get serializer =>
      _$awardRuleVersionResponseDtoAudienceEnumSerializer;

  const AwardRuleVersionResponseDtoAudienceEnum._(String name) : super(name);

  static BuiltSet<AwardRuleVersionResponseDtoAudienceEnum> get values =>
      _$awardRuleVersionResponseDtoAudienceEnumValues;
  static AwardRuleVersionResponseDtoAudienceEnum valueOf(String name) =>
      _$awardRuleVersionResponseDtoAudienceEnumValueOf(name);
}

class AwardRuleVersionResponseDtoPublicationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'on_approved_decision')
  static const AwardRuleVersionResponseDtoPublicationEnum onApprovedDecision =
      _$awardRuleVersionResponseDtoPublicationEnum_onApprovedDecision;

  static Serializer<AwardRuleVersionResponseDtoPublicationEnum>
  get serializer => _$awardRuleVersionResponseDtoPublicationEnumSerializer;

  const AwardRuleVersionResponseDtoPublicationEnum._(String name) : super(name);

  static BuiltSet<AwardRuleVersionResponseDtoPublicationEnum> get values =>
      _$awardRuleVersionResponseDtoPublicationEnumValues;
  static AwardRuleVersionResponseDtoPublicationEnum valueOf(String name) =>
      _$awardRuleVersionResponseDtoPublicationEnumValueOf(name);
}
