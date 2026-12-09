//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'identity_learner_relationship_dto.g.dart';

/// IdentityLearnerRelationshipDto
///
/// Properties:
/// * [id]
/// * [learnerId]
/// * [partyType]
/// * [partyId]
/// * [purpose]
/// * [state]
/// * [effectiveFrom]
/// * [effectiveTo]
/// * [version]
@BuiltValue()
abstract class IdentityLearnerRelationshipDto
    implements
        Built<
          IdentityLearnerRelationshipDto,
          IdentityLearnerRelationshipDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  @BuiltValueField(wireName: r'party_type')
  IdentityLearnerRelationshipDtoPartyTypeEnum get partyType;
  // enum partyTypeEnum {  guardian,  principal,  };

  @BuiltValueField(wireName: r'party_id')
  String get partyId;

  @BuiltValueField(wireName: r'purpose')
  IdentityLearnerRelationshipDtoPurposeEnum get purpose;
  // enum purposeEnum {  guardian,  payer,  sponsor,  pickup,  emergency_contact,  communication,  };

  @BuiltValueField(wireName: r'state')
  String get state;

  @BuiltValueField(wireName: r'effective_from')
  String get effectiveFrom;

  @BuiltValueField(wireName: r'effective_to')
  String? get effectiveTo;

  @BuiltValueField(wireName: r'version')
  num get version;

  IdentityLearnerRelationshipDto._();

  factory IdentityLearnerRelationshipDto([
    void updates(IdentityLearnerRelationshipDtoBuilder b),
  ]) = _$IdentityLearnerRelationshipDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IdentityLearnerRelationshipDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IdentityLearnerRelationshipDto> get serializer =>
      _$IdentityLearnerRelationshipDtoSerializer();
}

class _$IdentityLearnerRelationshipDtoSerializer
    implements PrimitiveSerializer<IdentityLearnerRelationshipDto> {
  @override
  final Iterable<Type> types = const [
    IdentityLearnerRelationshipDto,
    _$IdentityLearnerRelationshipDto,
  ];

  @override
  final String wireName = r'IdentityLearnerRelationshipDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IdentityLearnerRelationshipDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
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
        IdentityLearnerRelationshipDtoPartyTypeEnum,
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
      specifiedType: const FullType(IdentityLearnerRelationshipDtoPurposeEnum),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(String),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(String),
    );
    yield r'effective_to';
    yield object.effectiveTo == null
        ? null
        : serializers.serialize(
            object.effectiveTo,
            specifiedType: const FullType.nullable(String),
          );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    IdentityLearnerRelationshipDto object, {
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
    required IdentityLearnerRelationshipDtoBuilder result,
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
                      IdentityLearnerRelationshipDtoPartyTypeEnum,
                    ),
                  )
                  as IdentityLearnerRelationshipDtoPartyTypeEnum;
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
                      IdentityLearnerRelationshipDtoPurposeEnum,
                    ),
                  )
                  as IdentityLearnerRelationshipDtoPurposeEnum;
          result.purpose = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.state = valueDes;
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
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.effectiveTo = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IdentityLearnerRelationshipDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IdentityLearnerRelationshipDtoBuilder();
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

class IdentityLearnerRelationshipDtoPartyTypeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'guardian')
  static const IdentityLearnerRelationshipDtoPartyTypeEnum guardian =
      _$identityLearnerRelationshipDtoPartyTypeEnum_guardian;
  @BuiltValueEnumConst(wireName: r'principal')
  static const IdentityLearnerRelationshipDtoPartyTypeEnum principal =
      _$identityLearnerRelationshipDtoPartyTypeEnum_principal;

  static Serializer<IdentityLearnerRelationshipDtoPartyTypeEnum>
  get serializer => _$identityLearnerRelationshipDtoPartyTypeEnumSerializer;

  const IdentityLearnerRelationshipDtoPartyTypeEnum._(String name)
    : super(name);

  static BuiltSet<IdentityLearnerRelationshipDtoPartyTypeEnum> get values =>
      _$identityLearnerRelationshipDtoPartyTypeEnumValues;
  static IdentityLearnerRelationshipDtoPartyTypeEnum valueOf(String name) =>
      _$identityLearnerRelationshipDtoPartyTypeEnumValueOf(name);
}

class IdentityLearnerRelationshipDtoPurposeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'guardian')
  static const IdentityLearnerRelationshipDtoPurposeEnum guardian =
      _$identityLearnerRelationshipDtoPurposeEnum_guardian;
  @BuiltValueEnumConst(wireName: r'payer')
  static const IdentityLearnerRelationshipDtoPurposeEnum payer =
      _$identityLearnerRelationshipDtoPurposeEnum_payer;
  @BuiltValueEnumConst(wireName: r'sponsor')
  static const IdentityLearnerRelationshipDtoPurposeEnum sponsor =
      _$identityLearnerRelationshipDtoPurposeEnum_sponsor;
  @BuiltValueEnumConst(wireName: r'pickup')
  static const IdentityLearnerRelationshipDtoPurposeEnum pickup =
      _$identityLearnerRelationshipDtoPurposeEnum_pickup;
  @BuiltValueEnumConst(wireName: r'emergency_contact')
  static const IdentityLearnerRelationshipDtoPurposeEnum emergencyContact =
      _$identityLearnerRelationshipDtoPurposeEnum_emergencyContact;
  @BuiltValueEnumConst(wireName: r'communication')
  static const IdentityLearnerRelationshipDtoPurposeEnum communication =
      _$identityLearnerRelationshipDtoPurposeEnum_communication;

  static Serializer<IdentityLearnerRelationshipDtoPurposeEnum> get serializer =>
      _$identityLearnerRelationshipDtoPurposeEnumSerializer;

  const IdentityLearnerRelationshipDtoPurposeEnum._(String name) : super(name);

  static BuiltSet<IdentityLearnerRelationshipDtoPurposeEnum> get values =>
      _$identityLearnerRelationshipDtoPurposeEnumValues;
  static IdentityLearnerRelationshipDtoPurposeEnum valueOf(String name) =>
      _$identityLearnerRelationshipDtoPurposeEnumValueOf(name);
}
