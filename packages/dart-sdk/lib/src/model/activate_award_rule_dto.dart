//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'activate_award_rule_dto.g.dart';

/// ActivateAwardRuleDto
///
/// Properties:
/// * [intentId] - Client idempotency key
/// * [awardCode] - Award identifier
/// * [eligibility]
/// * [exclusions]
/// * [ties]
/// * [correction]
/// * [consent]
/// * [audience]
/// * [publication]
@BuiltValue()
abstract class ActivateAwardRuleDto
    implements Built<ActivateAwardRuleDto, ActivateAwardRuleDtoBuilder> {
  /// Client idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Award identifier
  @BuiltValueField(wireName: r'award_code')
  String get awardCode;

  @BuiltValueField(wireName: r'eligibility')
  ActivateAwardRuleDtoEligibilityEnum get eligibility;
  // enum eligibilityEnum {  approved_award_decision,  };

  @BuiltValueField(wireName: r'exclusions')
  ActivateAwardRuleDtoExclusionsEnum get exclusions;
  // enum exclusionsEnum {  withdrawn_or_pending,  };

  @BuiltValueField(wireName: r'ties')
  ActivateAwardRuleDtoTiesEnum get ties;
  // enum tiesEnum {  not_ranked,  };

  @BuiltValueField(wireName: r'correction')
  ActivateAwardRuleDtoCorrectionEnum get correction;
  // enum correctionEnum {  linked_correction,  };

  @BuiltValueField(wireName: r'consent')
  ActivateAwardRuleDtoConsentEnum get consent;
  // enum consentEnum {  granted_required,  };

  @BuiltValueField(wireName: r'audience')
  ActivateAwardRuleDtoAudienceEnum get audience;
  // enum audienceEnum {  issuer_transcript,  };

  @BuiltValueField(wireName: r'publication')
  ActivateAwardRuleDtoPublicationEnum get publication;
  // enum publicationEnum {  on_approved_decision,  };

  ActivateAwardRuleDto._();

  factory ActivateAwardRuleDto([void updates(ActivateAwardRuleDtoBuilder b)]) =
      _$ActivateAwardRuleDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ActivateAwardRuleDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ActivateAwardRuleDto> get serializer =>
      _$ActivateAwardRuleDtoSerializer();
}

class _$ActivateAwardRuleDtoSerializer
    implements PrimitiveSerializer<ActivateAwardRuleDto> {
  @override
  final Iterable<Type> types = const [
    ActivateAwardRuleDto,
    _$ActivateAwardRuleDto,
  ];

  @override
  final String wireName = r'ActivateAwardRuleDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ActivateAwardRuleDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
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
    yield r'eligibility';
    yield serializers.serialize(
      object.eligibility,
      specifiedType: const FullType(ActivateAwardRuleDtoEligibilityEnum),
    );
    yield r'exclusions';
    yield serializers.serialize(
      object.exclusions,
      specifiedType: const FullType(ActivateAwardRuleDtoExclusionsEnum),
    );
    yield r'ties';
    yield serializers.serialize(
      object.ties,
      specifiedType: const FullType(ActivateAwardRuleDtoTiesEnum),
    );
    yield r'correction';
    yield serializers.serialize(
      object.correction,
      specifiedType: const FullType(ActivateAwardRuleDtoCorrectionEnum),
    );
    yield r'consent';
    yield serializers.serialize(
      object.consent,
      specifiedType: const FullType(ActivateAwardRuleDtoConsentEnum),
    );
    yield r'audience';
    yield serializers.serialize(
      object.audience,
      specifiedType: const FullType(ActivateAwardRuleDtoAudienceEnum),
    );
    yield r'publication';
    yield serializers.serialize(
      object.publication,
      specifiedType: const FullType(ActivateAwardRuleDtoPublicationEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ActivateAwardRuleDto object, {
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
    required ActivateAwardRuleDtoBuilder result,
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
        case r'award_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.awardCode = valueDes;
          break;
        case r'eligibility':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ActivateAwardRuleDtoEligibilityEnum,
                    ),
                  )
                  as ActivateAwardRuleDtoEligibilityEnum;
          result.eligibility = valueDes;
          break;
        case r'exclusions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ActivateAwardRuleDtoExclusionsEnum,
                    ),
                  )
                  as ActivateAwardRuleDtoExclusionsEnum;
          result.exclusions = valueDes;
          break;
        case r'ties':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(ActivateAwardRuleDtoTiesEnum),
                  )
                  as ActivateAwardRuleDtoTiesEnum;
          result.ties = valueDes;
          break;
        case r'correction':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ActivateAwardRuleDtoCorrectionEnum,
                    ),
                  )
                  as ActivateAwardRuleDtoCorrectionEnum;
          result.correction = valueDes;
          break;
        case r'consent':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ActivateAwardRuleDtoConsentEnum,
                    ),
                  )
                  as ActivateAwardRuleDtoConsentEnum;
          result.consent = valueDes;
          break;
        case r'audience':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ActivateAwardRuleDtoAudienceEnum,
                    ),
                  )
                  as ActivateAwardRuleDtoAudienceEnum;
          result.audience = valueDes;
          break;
        case r'publication':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ActivateAwardRuleDtoPublicationEnum,
                    ),
                  )
                  as ActivateAwardRuleDtoPublicationEnum;
          result.publication = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ActivateAwardRuleDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ActivateAwardRuleDtoBuilder();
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

class ActivateAwardRuleDtoEligibilityEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'approved_award_decision')
  static const ActivateAwardRuleDtoEligibilityEnum approvedAwardDecision =
      _$activateAwardRuleDtoEligibilityEnum_approvedAwardDecision;

  static Serializer<ActivateAwardRuleDtoEligibilityEnum> get serializer =>
      _$activateAwardRuleDtoEligibilityEnumSerializer;

  const ActivateAwardRuleDtoEligibilityEnum._(String name) : super(name);

  static BuiltSet<ActivateAwardRuleDtoEligibilityEnum> get values =>
      _$activateAwardRuleDtoEligibilityEnumValues;
  static ActivateAwardRuleDtoEligibilityEnum valueOf(String name) =>
      _$activateAwardRuleDtoEligibilityEnumValueOf(name);
}

class ActivateAwardRuleDtoExclusionsEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'withdrawn_or_pending')
  static const ActivateAwardRuleDtoExclusionsEnum withdrawnOrPending =
      _$activateAwardRuleDtoExclusionsEnum_withdrawnOrPending;

  static Serializer<ActivateAwardRuleDtoExclusionsEnum> get serializer =>
      _$activateAwardRuleDtoExclusionsEnumSerializer;

  const ActivateAwardRuleDtoExclusionsEnum._(String name) : super(name);

  static BuiltSet<ActivateAwardRuleDtoExclusionsEnum> get values =>
      _$activateAwardRuleDtoExclusionsEnumValues;
  static ActivateAwardRuleDtoExclusionsEnum valueOf(String name) =>
      _$activateAwardRuleDtoExclusionsEnumValueOf(name);
}

class ActivateAwardRuleDtoTiesEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'not_ranked')
  static const ActivateAwardRuleDtoTiesEnum notRanked =
      _$activateAwardRuleDtoTiesEnum_notRanked;

  static Serializer<ActivateAwardRuleDtoTiesEnum> get serializer =>
      _$activateAwardRuleDtoTiesEnumSerializer;

  const ActivateAwardRuleDtoTiesEnum._(String name) : super(name);

  static BuiltSet<ActivateAwardRuleDtoTiesEnum> get values =>
      _$activateAwardRuleDtoTiesEnumValues;
  static ActivateAwardRuleDtoTiesEnum valueOf(String name) =>
      _$activateAwardRuleDtoTiesEnumValueOf(name);
}

class ActivateAwardRuleDtoCorrectionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'linked_correction')
  static const ActivateAwardRuleDtoCorrectionEnum linkedCorrection =
      _$activateAwardRuleDtoCorrectionEnum_linkedCorrection;

  static Serializer<ActivateAwardRuleDtoCorrectionEnum> get serializer =>
      _$activateAwardRuleDtoCorrectionEnumSerializer;

  const ActivateAwardRuleDtoCorrectionEnum._(String name) : super(name);

  static BuiltSet<ActivateAwardRuleDtoCorrectionEnum> get values =>
      _$activateAwardRuleDtoCorrectionEnumValues;
  static ActivateAwardRuleDtoCorrectionEnum valueOf(String name) =>
      _$activateAwardRuleDtoCorrectionEnumValueOf(name);
}

class ActivateAwardRuleDtoConsentEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'granted_required')
  static const ActivateAwardRuleDtoConsentEnum grantedRequired =
      _$activateAwardRuleDtoConsentEnum_grantedRequired;

  static Serializer<ActivateAwardRuleDtoConsentEnum> get serializer =>
      _$activateAwardRuleDtoConsentEnumSerializer;

  const ActivateAwardRuleDtoConsentEnum._(String name) : super(name);

  static BuiltSet<ActivateAwardRuleDtoConsentEnum> get values =>
      _$activateAwardRuleDtoConsentEnumValues;
  static ActivateAwardRuleDtoConsentEnum valueOf(String name) =>
      _$activateAwardRuleDtoConsentEnumValueOf(name);
}

class ActivateAwardRuleDtoAudienceEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'issuer_transcript')
  static const ActivateAwardRuleDtoAudienceEnum issuerTranscript =
      _$activateAwardRuleDtoAudienceEnum_issuerTranscript;

  static Serializer<ActivateAwardRuleDtoAudienceEnum> get serializer =>
      _$activateAwardRuleDtoAudienceEnumSerializer;

  const ActivateAwardRuleDtoAudienceEnum._(String name) : super(name);

  static BuiltSet<ActivateAwardRuleDtoAudienceEnum> get values =>
      _$activateAwardRuleDtoAudienceEnumValues;
  static ActivateAwardRuleDtoAudienceEnum valueOf(String name) =>
      _$activateAwardRuleDtoAudienceEnumValueOf(name);
}

class ActivateAwardRuleDtoPublicationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'on_approved_decision')
  static const ActivateAwardRuleDtoPublicationEnum onApprovedDecision =
      _$activateAwardRuleDtoPublicationEnum_onApprovedDecision;

  static Serializer<ActivateAwardRuleDtoPublicationEnum> get serializer =>
      _$activateAwardRuleDtoPublicationEnumSerializer;

  const ActivateAwardRuleDtoPublicationEnum._(String name) : super(name);

  static BuiltSet<ActivateAwardRuleDtoPublicationEnum> get values =>
      _$activateAwardRuleDtoPublicationEnumValues;
  static ActivateAwardRuleDtoPublicationEnum valueOf(String name) =>
      _$activateAwardRuleDtoPublicationEnumValueOf(name);
}
