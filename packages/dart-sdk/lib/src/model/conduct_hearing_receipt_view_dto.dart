//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'conduct_hearing_receipt_view_dto.g.dart';

/// ConductHearingReceiptViewDto
///
/// Properties:
/// * [id]
/// * [receiptKind]
/// * [partyRole]
/// * [accessible]
/// * [deliveredOn] - School-local day (YYYY-MM-DD)
/// * [createdAt]
@BuiltValue()
abstract class ConductHearingReceiptViewDto
    implements
        Built<
          ConductHearingReceiptViewDto,
          ConductHearingReceiptViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'receipt_kind')
  ConductHearingReceiptViewDtoReceiptKindEnum get receiptKind;
  // enum receiptKindEnum {  notice_delivered,  accommodation_required,  accommodation_provided,  participant_present,  absence_recorded,  };

  @BuiltValueField(wireName: r'party_role')
  ConductHearingReceiptViewDtoPartyRoleEnum? get partyRole;
  // enum partyRoleEnum {  learner,  advocate,  guardian,  };

  @BuiltValueField(wireName: r'accessible')
  bool get accessible;

  /// School-local day (YYYY-MM-DD)
  @BuiltValueField(wireName: r'delivered_on')
  String? get deliveredOn;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  ConductHearingReceiptViewDto._();

  factory ConductHearingReceiptViewDto([
    void updates(ConductHearingReceiptViewDtoBuilder b),
  ]) = _$ConductHearingReceiptViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ConductHearingReceiptViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConductHearingReceiptViewDto> get serializer =>
      _$ConductHearingReceiptViewDtoSerializer();
}

class _$ConductHearingReceiptViewDtoSerializer
    implements PrimitiveSerializer<ConductHearingReceiptViewDto> {
  @override
  final Iterable<Type> types = const [
    ConductHearingReceiptViewDto,
    _$ConductHearingReceiptViewDto,
  ];

  @override
  final String wireName = r'ConductHearingReceiptViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConductHearingReceiptViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'receipt_kind';
    yield serializers.serialize(
      object.receiptKind,
      specifiedType: const FullType(
        ConductHearingReceiptViewDtoReceiptKindEnum,
      ),
    );
    yield r'party_role';
    yield object.partyRole == null
        ? null
        : serializers.serialize(
            object.partyRole,
            specifiedType: const FullType.nullable(
              ConductHearingReceiptViewDtoPartyRoleEnum,
            ),
          );
    yield r'accessible';
    yield serializers.serialize(
      object.accessible,
      specifiedType: const FullType(bool),
    );
    yield r'delivered_on';
    yield object.deliveredOn == null
        ? null
        : serializers.serialize(
            object.deliveredOn,
            specifiedType: const FullType.nullable(String),
          );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ConductHearingReceiptViewDto object, {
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
    required ConductHearingReceiptViewDtoBuilder result,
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
        case r'receipt_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ConductHearingReceiptViewDtoReceiptKindEnum,
                    ),
                  )
                  as ConductHearingReceiptViewDtoReceiptKindEnum;
          result.receiptKind = valueDes;
          break;
        case r'party_role':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      ConductHearingReceiptViewDtoPartyRoleEnum,
                    ),
                  )
                  as ConductHearingReceiptViewDtoPartyRoleEnum?;
          if (valueDes == null) continue;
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
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.deliveredOn = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ConductHearingReceiptViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ConductHearingReceiptViewDtoBuilder();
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

class ConductHearingReceiptViewDtoReceiptKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'notice_delivered')
  static const ConductHearingReceiptViewDtoReceiptKindEnum noticeDelivered =
      _$conductHearingReceiptViewDtoReceiptKindEnum_noticeDelivered;
  @BuiltValueEnumConst(wireName: r'accommodation_required')
  static const ConductHearingReceiptViewDtoReceiptKindEnum
  accommodationRequired =
      _$conductHearingReceiptViewDtoReceiptKindEnum_accommodationRequired;
  @BuiltValueEnumConst(wireName: r'accommodation_provided')
  static const ConductHearingReceiptViewDtoReceiptKindEnum
  accommodationProvided =
      _$conductHearingReceiptViewDtoReceiptKindEnum_accommodationProvided;
  @BuiltValueEnumConst(wireName: r'participant_present')
  static const ConductHearingReceiptViewDtoReceiptKindEnum participantPresent =
      _$conductHearingReceiptViewDtoReceiptKindEnum_participantPresent;
  @BuiltValueEnumConst(wireName: r'absence_recorded')
  static const ConductHearingReceiptViewDtoReceiptKindEnum absenceRecorded =
      _$conductHearingReceiptViewDtoReceiptKindEnum_absenceRecorded;

  static Serializer<ConductHearingReceiptViewDtoReceiptKindEnum>
  get serializer => _$conductHearingReceiptViewDtoReceiptKindEnumSerializer;

  const ConductHearingReceiptViewDtoReceiptKindEnum._(String name)
    : super(name);

  static BuiltSet<ConductHearingReceiptViewDtoReceiptKindEnum> get values =>
      _$conductHearingReceiptViewDtoReceiptKindEnumValues;
  static ConductHearingReceiptViewDtoReceiptKindEnum valueOf(String name) =>
      _$conductHearingReceiptViewDtoReceiptKindEnumValueOf(name);
}

class ConductHearingReceiptViewDtoPartyRoleEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'learner')
  static const ConductHearingReceiptViewDtoPartyRoleEnum learner =
      _$conductHearingReceiptViewDtoPartyRoleEnum_learner;
  @BuiltValueEnumConst(wireName: r'advocate')
  static const ConductHearingReceiptViewDtoPartyRoleEnum advocate =
      _$conductHearingReceiptViewDtoPartyRoleEnum_advocate;
  @BuiltValueEnumConst(wireName: r'guardian')
  static const ConductHearingReceiptViewDtoPartyRoleEnum guardian =
      _$conductHearingReceiptViewDtoPartyRoleEnum_guardian;

  static Serializer<ConductHearingReceiptViewDtoPartyRoleEnum> get serializer =>
      _$conductHearingReceiptViewDtoPartyRoleEnumSerializer;

  const ConductHearingReceiptViewDtoPartyRoleEnum._(String name) : super(name);

  static BuiltSet<ConductHearingReceiptViewDtoPartyRoleEnum> get values =>
      _$conductHearingReceiptViewDtoPartyRoleEnumValues;
  static ConductHearingReceiptViewDtoPartyRoleEnum valueOf(String name) =>
      _$conductHearingReceiptViewDtoPartyRoleEnumValueOf(name);
}
