//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/guardian_companion_view_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/guardian_suspended_pickup_dto.dart';
import 'package:brightpath_api/src/model/same_contact_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'guardian_review_item_dto.g.dart';

/// GuardianReviewItemDto
///
/// Properties:
/// * [learner]
/// * [guardian]
/// * [caseId]
/// * [version]
/// * [state]
/// * [learnerId]
/// * [partyType]
/// * [partyId]
/// * [overdue]
/// * [waiting]
/// * [newPersonAdded]
/// * [sameContact]
/// * [suspendedPickups]
/// * [companions]
/// * [reason]
/// * [evidence]
/// * [canHold]
/// * [canPropose]
/// * [canWithdraw]
/// * [canReject]
/// * [canConfirm]
/// * [canLift]
@BuiltValue()
abstract class GuardianReviewItemDto
    implements Built<GuardianReviewItemDto, GuardianReviewItemDtoBuilder> {
  @BuiltValueField(wireName: r'learner')
  String get learner;

  @BuiltValueField(wireName: r'guardian')
  String get guardian;

  @BuiltValueField(wireName: r'case_id')
  String? get caseId;

  @BuiltValueField(wireName: r'version')
  num? get version;

  @BuiltValueField(wireName: r'state')
  String? get state;

  @BuiltValueField(wireName: r'learner_id')
  String? get learnerId;

  @BuiltValueField(wireName: r'party_type')
  String? get partyType;

  @BuiltValueField(wireName: r'party_id')
  String? get partyId;

  @BuiltValueField(wireName: r'overdue')
  bool? get overdue;

  @BuiltValueField(wireName: r'waiting')
  bool? get waiting;

  @BuiltValueField(wireName: r'new_person_added')
  bool? get newPersonAdded;

  @BuiltValueField(wireName: r'same_contact')
  BuiltList<SameContactDto>? get sameContact;

  @BuiltValueField(wireName: r'suspended_pickups')
  BuiltList<GuardianSuspendedPickupDto>? get suspendedPickups;

  @BuiltValueField(wireName: r'companions')
  BuiltList<GuardianCompanionViewDto>? get companions;

  @BuiltValueField(wireName: r'reason')
  String? get reason;

  @BuiltValueField(wireName: r'evidence')
  String? get evidence;

  @BuiltValueField(wireName: r'can_hold')
  bool? get canHold;

  @BuiltValueField(wireName: r'can_propose')
  bool? get canPropose;

  @BuiltValueField(wireName: r'can_withdraw')
  bool? get canWithdraw;

  @BuiltValueField(wireName: r'can_reject')
  bool? get canReject;

  @BuiltValueField(wireName: r'can_confirm')
  bool? get canConfirm;

  @BuiltValueField(wireName: r'can_lift')
  bool? get canLift;

  GuardianReviewItemDto._();

  factory GuardianReviewItemDto(
      [void updates(GuardianReviewItemDtoBuilder b)]) = _$GuardianReviewItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GuardianReviewItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GuardianReviewItemDto> get serializer =>
      _$GuardianReviewItemDtoSerializer();
}

class _$GuardianReviewItemDtoSerializer
    implements PrimitiveSerializer<GuardianReviewItemDto> {
  @override
  final Iterable<Type> types = const [
    GuardianReviewItemDto,
    _$GuardianReviewItemDto
  ];

  @override
  final String wireName = r'GuardianReviewItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GuardianReviewItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'learner';
    yield serializers.serialize(
      object.learner,
      specifiedType: const FullType(String),
    );
    yield r'guardian';
    yield serializers.serialize(
      object.guardian,
      specifiedType: const FullType(String),
    );
    if (object.caseId != null) {
      yield r'case_id';
      yield serializers.serialize(
        object.caseId,
        specifiedType: const FullType(String),
      );
    }
    if (object.version != null) {
      yield r'version';
      yield serializers.serialize(
        object.version,
        specifiedType: const FullType(num),
      );
    }
    if (object.state != null) {
      yield r'state';
      yield serializers.serialize(
        object.state,
        specifiedType: const FullType(String),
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
        specifiedType: const FullType(String),
      );
    }
    if (object.partyId != null) {
      yield r'party_id';
      yield serializers.serialize(
        object.partyId,
        specifiedType: const FullType(String),
      );
    }
    if (object.overdue != null) {
      yield r'overdue';
      yield serializers.serialize(
        object.overdue,
        specifiedType: const FullType(bool),
      );
    }
    if (object.waiting != null) {
      yield r'waiting';
      yield serializers.serialize(
        object.waiting,
        specifiedType: const FullType(bool),
      );
    }
    if (object.newPersonAdded != null) {
      yield r'new_person_added';
      yield serializers.serialize(
        object.newPersonAdded,
        specifiedType: const FullType(bool),
      );
    }
    if (object.sameContact != null) {
      yield r'same_contact';
      yield serializers.serialize(
        object.sameContact,
        specifiedType: const FullType(BuiltList, [FullType(SameContactDto)]),
      );
    }
    if (object.suspendedPickups != null) {
      yield r'suspended_pickups';
      yield serializers.serialize(
        object.suspendedPickups,
        specifiedType:
            const FullType(BuiltList, [FullType(GuardianSuspendedPickupDto)]),
      );
    }
    if (object.companions != null) {
      yield r'companions';
      yield serializers.serialize(
        object.companions,
        specifiedType:
            const FullType(BuiltList, [FullType(GuardianCompanionViewDto)]),
      );
    }
    if (object.reason != null) {
      yield r'reason';
      yield serializers.serialize(
        object.reason,
        specifiedType: const FullType(String),
      );
    }
    if (object.evidence != null) {
      yield r'evidence';
      yield serializers.serialize(
        object.evidence,
        specifiedType: const FullType(String),
      );
    }
    if (object.canHold != null) {
      yield r'can_hold';
      yield serializers.serialize(
        object.canHold,
        specifiedType: const FullType(bool),
      );
    }
    if (object.canPropose != null) {
      yield r'can_propose';
      yield serializers.serialize(
        object.canPropose,
        specifiedType: const FullType(bool),
      );
    }
    if (object.canWithdraw != null) {
      yield r'can_withdraw';
      yield serializers.serialize(
        object.canWithdraw,
        specifiedType: const FullType(bool),
      );
    }
    if (object.canReject != null) {
      yield r'can_reject';
      yield serializers.serialize(
        object.canReject,
        specifiedType: const FullType(bool),
      );
    }
    if (object.canConfirm != null) {
      yield r'can_confirm';
      yield serializers.serialize(
        object.canConfirm,
        specifiedType: const FullType(bool),
      );
    }
    if (object.canLift != null) {
      yield r'can_lift';
      yield serializers.serialize(
        object.canLift,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    GuardianReviewItemDto object, {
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
    required GuardianReviewItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'learner':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.learner = valueDes;
          break;
        case r'guardian':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.guardian = valueDes;
          break;
        case r'case_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.caseId = valueDes;
          break;
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.version = valueDes;
          break;
        case r'state':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.state = valueDes;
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
            specifiedType: const FullType(String),
          ) as String;
          result.partyType = valueDes;
          break;
        case r'party_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.partyId = valueDes;
          break;
        case r'overdue':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.overdue = valueDes;
          break;
        case r'waiting':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.waiting = valueDes;
          break;
        case r'new_person_added':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.newPersonAdded = valueDes;
          break;
        case r'same_contact':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(SameContactDto)]),
          ) as BuiltList<SameContactDto>;
          result.sameContact.replace(valueDes);
          break;
        case r'suspended_pickups':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(GuardianSuspendedPickupDto)]),
          ) as BuiltList<GuardianSuspendedPickupDto>;
          result.suspendedPickups.replace(valueDes);
          break;
        case r'companions':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(GuardianCompanionViewDto)]),
          ) as BuiltList<GuardianCompanionViewDto>;
          result.companions.replace(valueDes);
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'evidence':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.evidence = valueDes;
          break;
        case r'can_hold':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.canHold = valueDes;
          break;
        case r'can_propose':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.canPropose = valueDes;
          break;
        case r'can_withdraw':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.canWithdraw = valueDes;
          break;
        case r'can_reject':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.canReject = valueDes;
          break;
        case r'can_confirm':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.canConfirm = valueDes;
          break;
        case r'can_lift':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.canLift = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  GuardianReviewItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GuardianReviewItemDtoBuilder();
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
