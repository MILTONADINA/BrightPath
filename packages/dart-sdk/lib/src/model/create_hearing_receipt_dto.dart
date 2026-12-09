//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_hearing_receipt_dto.g.dart';

/// CreateHearingReceiptDto
///
/// Properties:
/// * [intentId] - Client-generated intent id; a replay with it yields one receipt
/// * [receiptKind] - What the receipt evidences
/// * [partyRole] - Party named by presence or absence receipts
/// * [accessible] - Whether the notice was delivered in an accessible format
/// * [deliveredOn] - School-local day the notice was delivered (YYYY-MM-DD)
@BuiltValue()
abstract class CreateHearingReceiptDto
    implements Built<CreateHearingReceiptDto, CreateHearingReceiptDtoBuilder> {
  /// Client-generated intent id; a replay with it yields one receipt
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// What the receipt evidences
  @BuiltValueField(wireName: r'receipt_kind')
  CreateHearingReceiptDtoReceiptKindEnum get receiptKind;
  // enum receiptKindEnum {  notice_delivered,  accommodation_required,  accommodation_provided,  participant_present,  absence_recorded,  };

  /// Party named by presence or absence receipts
  @BuiltValueField(wireName: r'party_role')
  CreateHearingReceiptDtoPartyRoleEnum? get partyRole;
  // enum partyRoleEnum {  learner,  advocate,  guardian,  };

  /// Whether the notice was delivered in an accessible format
  @BuiltValueField(wireName: r'accessible')
  bool? get accessible;

  /// School-local day the notice was delivered (YYYY-MM-DD)
  @BuiltValueField(wireName: r'delivered_on')
  String? get deliveredOn;

  CreateHearingReceiptDto._();

  factory CreateHearingReceiptDto([
    void updates(CreateHearingReceiptDtoBuilder b),
  ]) = _$CreateHearingReceiptDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateHearingReceiptDtoBuilder b) =>
      b..accessible = false;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateHearingReceiptDto> get serializer =>
      _$CreateHearingReceiptDtoSerializer();
}

class _$CreateHearingReceiptDtoSerializer
    implements PrimitiveSerializer<CreateHearingReceiptDto> {
  @override
  final Iterable<Type> types = const [
    CreateHearingReceiptDto,
    _$CreateHearingReceiptDto,
  ];

  @override
  final String wireName = r'CreateHearingReceiptDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateHearingReceiptDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'receipt_kind';
    yield serializers.serialize(
      object.receiptKind,
      specifiedType: const FullType(CreateHearingReceiptDtoReceiptKindEnum),
    );
    if (object.partyRole != null) {
      yield r'party_role';
      yield serializers.serialize(
        object.partyRole,
        specifiedType: const FullType(CreateHearingReceiptDtoPartyRoleEnum),
      );
    }
    if (object.accessible != null) {
      yield r'accessible';
      yield serializers.serialize(
        object.accessible,
        specifiedType: const FullType(bool),
      );
    }
    if (object.deliveredOn != null) {
      yield r'delivered_on';
      yield serializers.serialize(
        object.deliveredOn,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateHearingReceiptDto object, {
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
    required CreateHearingReceiptDtoBuilder result,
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
        case r'receipt_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateHearingReceiptDtoReceiptKindEnum,
                    ),
                  )
                  as CreateHearingReceiptDtoReceiptKindEnum;
          result.receiptKind = valueDes;
          break;
        case r'party_role':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateHearingReceiptDtoPartyRoleEnum,
                    ),
                  )
                  as CreateHearingReceiptDtoPartyRoleEnum;
          result.partyRole = valueDes;
          break;
        case r'accessible':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.accessible = valueDes;
          break;
        case r'delivered_on':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.deliveredOn = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateHearingReceiptDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateHearingReceiptDtoBuilder();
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

class CreateHearingReceiptDtoReceiptKindEnum extends EnumClass {
  /// What the receipt evidences
  @BuiltValueEnumConst(wireName: r'notice_delivered')
  static const CreateHearingReceiptDtoReceiptKindEnum noticeDelivered =
      _$createHearingReceiptDtoReceiptKindEnum_noticeDelivered;

  /// What the receipt evidences
  @BuiltValueEnumConst(wireName: r'accommodation_required')
  static const CreateHearingReceiptDtoReceiptKindEnum accommodationRequired =
      _$createHearingReceiptDtoReceiptKindEnum_accommodationRequired;

  /// What the receipt evidences
  @BuiltValueEnumConst(wireName: r'accommodation_provided')
  static const CreateHearingReceiptDtoReceiptKindEnum accommodationProvided =
      _$createHearingReceiptDtoReceiptKindEnum_accommodationProvided;

  /// What the receipt evidences
  @BuiltValueEnumConst(wireName: r'participant_present')
  static const CreateHearingReceiptDtoReceiptKindEnum participantPresent =
      _$createHearingReceiptDtoReceiptKindEnum_participantPresent;

  /// What the receipt evidences
  @BuiltValueEnumConst(wireName: r'absence_recorded')
  static const CreateHearingReceiptDtoReceiptKindEnum absenceRecorded =
      _$createHearingReceiptDtoReceiptKindEnum_absenceRecorded;

  static Serializer<CreateHearingReceiptDtoReceiptKindEnum> get serializer =>
      _$createHearingReceiptDtoReceiptKindEnumSerializer;

  const CreateHearingReceiptDtoReceiptKindEnum._(String name) : super(name);

  static BuiltSet<CreateHearingReceiptDtoReceiptKindEnum> get values =>
      _$createHearingReceiptDtoReceiptKindEnumValues;
  static CreateHearingReceiptDtoReceiptKindEnum valueOf(String name) =>
      _$createHearingReceiptDtoReceiptKindEnumValueOf(name);
}

class CreateHearingReceiptDtoPartyRoleEnum extends EnumClass {
  /// Party named by presence or absence receipts
  @BuiltValueEnumConst(wireName: r'learner')
  static const CreateHearingReceiptDtoPartyRoleEnum learner =
      _$createHearingReceiptDtoPartyRoleEnum_learner;

  /// Party named by presence or absence receipts
  @BuiltValueEnumConst(wireName: r'advocate')
  static const CreateHearingReceiptDtoPartyRoleEnum advocate =
      _$createHearingReceiptDtoPartyRoleEnum_advocate;

  /// Party named by presence or absence receipts
  @BuiltValueEnumConst(wireName: r'guardian')
  static const CreateHearingReceiptDtoPartyRoleEnum guardian =
      _$createHearingReceiptDtoPartyRoleEnum_guardian;

  static Serializer<CreateHearingReceiptDtoPartyRoleEnum> get serializer =>
      _$createHearingReceiptDtoPartyRoleEnumSerializer;

  const CreateHearingReceiptDtoPartyRoleEnum._(String name) : super(name);

  static BuiltSet<CreateHearingReceiptDtoPartyRoleEnum> get values =>
      _$createHearingReceiptDtoPartyRoleEnumValues;
  static CreateHearingReceiptDtoPartyRoleEnum valueOf(String name) =>
      _$createHearingReceiptDtoPartyRoleEnumValueOf(name);
}
