//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'identity_learner_relationship_establish_dto.g.dart';

/// IdentityLearnerRelationshipEstablishDto
///
/// Properties:
/// * [intentId] - Client intent id (zero-or-one effect)
/// * [learnerId] - Learner the relationship is for
/// * [partyType]
/// * [partyId] - Guardian record or principal id
/// * [purpose]
/// * [effectiveFrom] - Start of the effective interval (ISO 8601 instant)
/// * [effectiveTo] - Exclusive end of the effective interval
/// * [proofRef] - Opaque reference to the verified proof
/// * [consentBasisRef] - Opaque consent-basis reference
/// * [custodyRestrictionRef] - Opaque custody-restriction reference
@BuiltValue()
abstract class IdentityLearnerRelationshipEstablishDto
    implements
        Built<
          IdentityLearnerRelationshipEstablishDto,
          IdentityLearnerRelationshipEstablishDtoBuilder
        > {
  /// Client intent id (zero-or-one effect)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Learner the relationship is for
  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  @BuiltValueField(wireName: r'party_type')
  IdentityLearnerRelationshipEstablishDtoPartyTypeEnum get partyType;
  // enum partyTypeEnum {  guardian,  principal,  };

  /// Guardian record or principal id
  @BuiltValueField(wireName: r'party_id')
  String get partyId;

  @BuiltValueField(wireName: r'purpose')
  IdentityLearnerRelationshipEstablishDtoPurposeEnum get purpose;
  // enum purposeEnum {  guardian,  payer,  sponsor,  pickup,  emergency_contact,  communication,  };

  /// Start of the effective interval (ISO 8601 instant)
  @BuiltValueField(wireName: r'effective_from')
  String get effectiveFrom;

  /// Exclusive end of the effective interval
  @BuiltValueField(wireName: r'effective_to')
  String? get effectiveTo;

  /// Opaque reference to the verified proof
  @BuiltValueField(wireName: r'proof_ref')
  String get proofRef;

  /// Opaque consent-basis reference
  @BuiltValueField(wireName: r'consent_basis_ref')
  String? get consentBasisRef;

  /// Opaque custody-restriction reference
  @BuiltValueField(wireName: r'custody_restriction_ref')
  String? get custodyRestrictionRef;

  IdentityLearnerRelationshipEstablishDto._();

  factory IdentityLearnerRelationshipEstablishDto([
    void updates(IdentityLearnerRelationshipEstablishDtoBuilder b),
  ]) = _$IdentityLearnerRelationshipEstablishDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IdentityLearnerRelationshipEstablishDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IdentityLearnerRelationshipEstablishDto> get serializer =>
      _$IdentityLearnerRelationshipEstablishDtoSerializer();
}

class _$IdentityLearnerRelationshipEstablishDtoSerializer
    implements PrimitiveSerializer<IdentityLearnerRelationshipEstablishDto> {
  @override
  final Iterable<Type> types = const [
    IdentityLearnerRelationshipEstablishDto,
    _$IdentityLearnerRelationshipEstablishDto,
  ];

  @override
  final String wireName = r'IdentityLearnerRelationshipEstablishDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IdentityLearnerRelationshipEstablishDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
      specifiedType: const FullType(String),
    );
    yield r'party_type';
    yield serializers.serialize(
      object.partyType,
      specifiedType: const FullType(
        IdentityLearnerRelationshipEstablishDtoPartyTypeEnum,
      ),
    );
    yield r'party_id';
    yield serializers.serialize(
      object.partyId,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(
        IdentityLearnerRelationshipEstablishDtoPurposeEnum,
      ),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(String),
    );
    if (object.effectiveTo != null) {
      yield r'effective_to';
      yield serializers.serialize(
        object.effectiveTo,
        specifiedType: const FullType(String),
      );
    }
    yield r'proof_ref';
    yield serializers.serialize(
      object.proofRef,
      specifiedType: const FullType(String),
    );
    if (object.consentBasisRef != null) {
      yield r'consent_basis_ref';
      yield serializers.serialize(
        object.consentBasisRef,
        specifiedType: const FullType(String),
      );
    }
    if (object.custodyRestrictionRef != null) {
      yield r'custody_restriction_ref';
      yield serializers.serialize(
        object.custodyRestrictionRef,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    IdentityLearnerRelationshipEstablishDto object, {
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
    required IdentityLearnerRelationshipEstablishDtoBuilder result,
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
        case r'learner_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerId = valueDes;
          break;
        case r'party_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      IdentityLearnerRelationshipEstablishDtoPartyTypeEnum,
                    ),
                  )
                  as IdentityLearnerRelationshipEstablishDtoPartyTypeEnum;
          result.partyType = valueDes;
          break;
        case r'party_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.partyId = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      IdentityLearnerRelationshipEstablishDtoPurposeEnum,
                    ),
                  )
                  as IdentityLearnerRelationshipEstablishDtoPurposeEnum;
          result.purpose = valueDes;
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
        case r'proof_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.proofRef = valueDes;
          break;
        case r'consent_basis_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.consentBasisRef = valueDes;
          break;
        case r'custody_restriction_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.custodyRestrictionRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IdentityLearnerRelationshipEstablishDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IdentityLearnerRelationshipEstablishDtoBuilder();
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

class IdentityLearnerRelationshipEstablishDtoPartyTypeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'guardian')
  static const IdentityLearnerRelationshipEstablishDtoPartyTypeEnum guardian =
      _$identityLearnerRelationshipEstablishDtoPartyTypeEnum_guardian;
  @BuiltValueEnumConst(wireName: r'principal')
  static const IdentityLearnerRelationshipEstablishDtoPartyTypeEnum principal =
      _$identityLearnerRelationshipEstablishDtoPartyTypeEnum_principal;

  static Serializer<IdentityLearnerRelationshipEstablishDtoPartyTypeEnum>
  get serializer =>
      _$identityLearnerRelationshipEstablishDtoPartyTypeEnumSerializer;

  const IdentityLearnerRelationshipEstablishDtoPartyTypeEnum._(String name)
    : super(name);

  static BuiltSet<IdentityLearnerRelationshipEstablishDtoPartyTypeEnum>
  get values => _$identityLearnerRelationshipEstablishDtoPartyTypeEnumValues;
  static IdentityLearnerRelationshipEstablishDtoPartyTypeEnum valueOf(
    String name,
  ) => _$identityLearnerRelationshipEstablishDtoPartyTypeEnumValueOf(name);
}

class IdentityLearnerRelationshipEstablishDtoPurposeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'guardian')
  static const IdentityLearnerRelationshipEstablishDtoPurposeEnum guardian =
      _$identityLearnerRelationshipEstablishDtoPurposeEnum_guardian;
  @BuiltValueEnumConst(wireName: r'payer')
  static const IdentityLearnerRelationshipEstablishDtoPurposeEnum payer =
      _$identityLearnerRelationshipEstablishDtoPurposeEnum_payer;
  @BuiltValueEnumConst(wireName: r'sponsor')
  static const IdentityLearnerRelationshipEstablishDtoPurposeEnum sponsor =
      _$identityLearnerRelationshipEstablishDtoPurposeEnum_sponsor;
  @BuiltValueEnumConst(wireName: r'pickup')
  static const IdentityLearnerRelationshipEstablishDtoPurposeEnum pickup =
      _$identityLearnerRelationshipEstablishDtoPurposeEnum_pickup;
  @BuiltValueEnumConst(wireName: r'emergency_contact')
  static const IdentityLearnerRelationshipEstablishDtoPurposeEnum
  emergencyContact =
      _$identityLearnerRelationshipEstablishDtoPurposeEnum_emergencyContact;
  @BuiltValueEnumConst(wireName: r'communication')
  static const IdentityLearnerRelationshipEstablishDtoPurposeEnum
  communication =
      _$identityLearnerRelationshipEstablishDtoPurposeEnum_communication;

  static Serializer<IdentityLearnerRelationshipEstablishDtoPurposeEnum>
  get serializer =>
      _$identityLearnerRelationshipEstablishDtoPurposeEnumSerializer;

  const IdentityLearnerRelationshipEstablishDtoPurposeEnum._(String name)
    : super(name);

  static BuiltSet<IdentityLearnerRelationshipEstablishDtoPurposeEnum>
  get values => _$identityLearnerRelationshipEstablishDtoPurposeEnumValues;
  static IdentityLearnerRelationshipEstablishDtoPurposeEnum valueOf(
    String name,
  ) => _$identityLearnerRelationshipEstablishDtoPurposeEnumValueOf(name);
}
