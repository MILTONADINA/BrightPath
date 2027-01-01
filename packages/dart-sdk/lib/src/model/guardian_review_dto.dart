//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/guardian_companion_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'guardian_review_dto.g.dart';

/// GuardianReviewDto
///
/// Properties:
/// * [action]
/// * [intentId]
/// * [caseId]
/// * [expectedVersion]
/// * [learnerId]
/// * [partyType]
/// * [partyId]
/// * [reason]
/// * [evidence]
/// * [leaveIds]
/// * [companions]
/// * [pickupId]
@BuiltValue()
abstract class GuardianReviewDto
    implements Built<GuardianReviewDto, GuardianReviewDtoBuilder> {
  @BuiltValueField(wireName: r'action')
  GuardianReviewDtoActionEnum get action;
  // enum actionEnum {  hold,  propose_end,  withdraw,  reject,  confirm_end,  lift,  release_pickup,  };

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'case_id')
  String? get caseId;

  @BuiltValueField(wireName: r'expected_version')
  num? get expectedVersion;

  @BuiltValueField(wireName: r'learner_id')
  String? get learnerId;

  @BuiltValueField(wireName: r'party_type')
  GuardianReviewDtoPartyTypeEnum? get partyType;
  // enum partyTypeEnum {  guardian,  principal,  };

  @BuiltValueField(wireName: r'party_id')
  String? get partyId;

  @BuiltValueField(wireName: r'reason')
  GuardianReviewDtoReasonEnum? get reason;
  // enum reasonEnum {  age_dispute,  custody_dispute,  account_restriction,  withdrawal,  };

  @BuiltValueField(wireName: r'evidence')
  String? get evidence;

  @BuiltValueField(wireName: r'leave_ids')
  BuiltList<String>? get leaveIds;

  @BuiltValueField(wireName: r'companions')
  BuiltList<GuardianCompanionDto>? get companions;

  @BuiltValueField(wireName: r'pickup_id')
  String? get pickupId;

  GuardianReviewDto._();

  factory GuardianReviewDto([void updates(GuardianReviewDtoBuilder b)]) =
      _$GuardianReviewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GuardianReviewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GuardianReviewDto> get serializer =>
      _$GuardianReviewDtoSerializer();
}

class _$GuardianReviewDtoSerializer
    implements PrimitiveSerializer<GuardianReviewDto> {
  @override
  final Iterable<Type> types = const [GuardianReviewDto, _$GuardianReviewDto];

  @override
  final String wireName = r'GuardianReviewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GuardianReviewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'action';
    yield serializers.serialize(
      object.action,
      specifiedType: const FullType(GuardianReviewDtoActionEnum),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    if (object.caseId != null) {
      yield r'case_id';
      yield serializers.serialize(
        object.caseId,
        specifiedType: const FullType(String),
      );
    }
    if (object.expectedVersion != null) {
      yield r'expected_version';
      yield serializers.serialize(
        object.expectedVersion,
        specifiedType: const FullType(num),
      );
    }
    if (object.learnerId != null) {
      yield r'learner_id';
      yield serializers.serialize(
        object.learnerId,
        specifiedType: const FullType(String),
      );
    }
    if (object.partyType != null) {
      yield r'party_type';
      yield serializers.serialize(
        object.partyType,
        specifiedType: const FullType(GuardianReviewDtoPartyTypeEnum),
      );
    }
    if (object.partyId != null) {
      yield r'party_id';
      yield serializers.serialize(
        object.partyId,
        specifiedType: const FullType(String),
      );
    }
    if (object.reason != null) {
      yield r'reason';
      yield serializers.serialize(
        object.reason,
        specifiedType: const FullType(GuardianReviewDtoReasonEnum),
      );
    }
    if (object.evidence != null) {
      yield r'evidence';
      yield serializers.serialize(
        object.evidence,
        specifiedType: const FullType(String),
      );
    }
    if (object.leaveIds != null) {
      yield r'leave_ids';
      yield serializers.serialize(
        object.leaveIds,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    if (object.companions != null) {
      yield r'companions';
      yield serializers.serialize(
        object.companions,
        specifiedType:
            const FullType(BuiltList, [FullType(GuardianCompanionDto)]),
      );
    }
    if (object.pickupId != null) {
      yield r'pickup_id';
      yield serializers.serialize(
        object.pickupId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    GuardianReviewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required GuardianReviewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'action':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(GuardianReviewDtoActionEnum),
          ) as GuardianReviewDtoActionEnum;
          result.action = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'case_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.caseId = valueDes;
          break;
        case r'expected_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.expectedVersion = valueDes;
          break;
        case r'learner_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.learnerId = valueDes;
          break;
        case r'party_type':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(GuardianReviewDtoPartyTypeEnum),
          ) as GuardianReviewDtoPartyTypeEnum;
          result.partyType = valueDes;
          break;
        case r'party_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.partyId = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(GuardianReviewDtoReasonEnum),
          ) as GuardianReviewDtoReasonEnum;
          result.reason = valueDes;
          break;
        case r'evidence':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.evidence = valueDes;
          break;
        case r'leave_ids':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.leaveIds.replace(valueDes);
          break;
        case r'companions':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(GuardianCompanionDto)]),
          ) as BuiltList<GuardianCompanionDto>;
          result.companions.replace(valueDes);
          break;
        case r'pickup_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.pickupId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  GuardianReviewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GuardianReviewDtoBuilder();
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

class GuardianReviewDtoActionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'hold')
  static const GuardianReviewDtoActionEnum hold =
      _$guardianReviewDtoActionEnum_hold;
  @BuiltValueEnumConst(wireName: r'propose_end')
  static const GuardianReviewDtoActionEnum proposeEnd =
      _$guardianReviewDtoActionEnum_proposeEnd;
  @BuiltValueEnumConst(wireName: r'withdraw')
  static const GuardianReviewDtoActionEnum withdraw =
      _$guardianReviewDtoActionEnum_withdraw;
  @BuiltValueEnumConst(wireName: r'reject')
  static const GuardianReviewDtoActionEnum reject =
      _$guardianReviewDtoActionEnum_reject;
  @BuiltValueEnumConst(wireName: r'confirm_end')
  static const GuardianReviewDtoActionEnum confirmEnd =
      _$guardianReviewDtoActionEnum_confirmEnd;
  @BuiltValueEnumConst(wireName: r'lift')
  static const GuardianReviewDtoActionEnum lift =
      _$guardianReviewDtoActionEnum_lift;
  @BuiltValueEnumConst(wireName: r'release_pickup')
  static const GuardianReviewDtoActionEnum releasePickup =
      _$guardianReviewDtoActionEnum_releasePickup;

  static Serializer<GuardianReviewDtoActionEnum> get serializer =>
      _$guardianReviewDtoActionEnumSerializer;

  const GuardianReviewDtoActionEnum._(String name) : super(name);

  static BuiltSet<GuardianReviewDtoActionEnum> get values =>
      _$guardianReviewDtoActionEnumValues;
  static GuardianReviewDtoActionEnum valueOf(String name) =>
      _$guardianReviewDtoActionEnumValueOf(name);
}

class GuardianReviewDtoPartyTypeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'guardian')
  static const GuardianReviewDtoPartyTypeEnum guardian =
      _$guardianReviewDtoPartyTypeEnum_guardian;
  @BuiltValueEnumConst(wireName: r'principal')
  static const GuardianReviewDtoPartyTypeEnum principal =
      _$guardianReviewDtoPartyTypeEnum_principal;

  static Serializer<GuardianReviewDtoPartyTypeEnum> get serializer =>
      _$guardianReviewDtoPartyTypeEnumSerializer;

  const GuardianReviewDtoPartyTypeEnum._(String name) : super(name);

  static BuiltSet<GuardianReviewDtoPartyTypeEnum> get values =>
      _$guardianReviewDtoPartyTypeEnumValues;
  static GuardianReviewDtoPartyTypeEnum valueOf(String name) =>
      _$guardianReviewDtoPartyTypeEnumValueOf(name);
}

class GuardianReviewDtoReasonEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'age_dispute')
  static const GuardianReviewDtoReasonEnum ageDispute =
      _$guardianReviewDtoReasonEnum_ageDispute;
  @BuiltValueEnumConst(wireName: r'custody_dispute')
  static const GuardianReviewDtoReasonEnum custodyDispute =
      _$guardianReviewDtoReasonEnum_custodyDispute;
  @BuiltValueEnumConst(wireName: r'account_restriction')
  static const GuardianReviewDtoReasonEnum accountRestriction =
      _$guardianReviewDtoReasonEnum_accountRestriction;
  @BuiltValueEnumConst(wireName: r'withdrawal')
  static const GuardianReviewDtoReasonEnum withdrawal =
      _$guardianReviewDtoReasonEnum_withdrawal;

  static Serializer<GuardianReviewDtoReasonEnum> get serializer =>
      _$guardianReviewDtoReasonEnumSerializer;

  const GuardianReviewDtoReasonEnum._(String name) : super(name);

  static BuiltSet<GuardianReviewDtoReasonEnum> get values =>
      _$guardianReviewDtoReasonEnumValues;
  static GuardianReviewDtoReasonEnum valueOf(String name) =>
      _$guardianReviewDtoReasonEnumValueOf(name);
}
