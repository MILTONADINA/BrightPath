//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_ledger_refund_response_dto.g.dart';

/// FinanceLedgerRefundResponseDto
///
/// Properties:
/// * [id]
/// * [kind]
/// * [origin]
/// * [settlementId]
/// * [studentId]
/// * [amount]
/// * [currency]
/// * [status]
/// * [destinationKind]
/// * [destinationRef]
/// * [custodyEvidenceRef]
/// * [requestedBy]
/// * [approvedBy]
/// * [version]
/// * [isPayment] - Always false: a refund is never cash or provider settlement
@BuiltValue()
abstract class FinanceLedgerRefundResponseDto
    implements
        Built<
          FinanceLedgerRefundResponseDto,
          FinanceLedgerRefundResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'kind')
  FinanceLedgerRefundResponseDtoKindEnum get kind;
  // enum kindEnum {  refund,  };

  @BuiltValueField(wireName: r'origin')
  FinanceLedgerRefundResponseDtoOriginEnum get origin;
  // enum originEnum {  manual,  };

  @BuiltValueField(wireName: r'settlement_id')
  String get settlementId;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'amount')
  String get amount;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'status')
  FinanceLedgerRefundResponseDtoStatusEnum get status;
  // enum statusEnum {  requested,  applied,  rejected,  };

  @BuiltValueField(wireName: r'destination_kind')
  FinanceLedgerRefundResponseDtoDestinationKindEnum get destinationKind;
  // enum destinationKindEnum {  cash,  bank,  };

  @BuiltValueField(wireName: r'destination_ref')
  String? get destinationRef;

  @BuiltValueField(wireName: r'custody_evidence_ref')
  String? get custodyEvidenceRef;

  @BuiltValueField(wireName: r'requested_by')
  String? get requestedBy;

  @BuiltValueField(wireName: r'approved_by')
  String? get approvedBy;

  @BuiltValueField(wireName: r'version')
  num get version;

  /// Always false: a refund is never cash or provider settlement
  @BuiltValueField(wireName: r'is_payment')
  bool get isPayment;

  FinanceLedgerRefundResponseDto._();

  factory FinanceLedgerRefundResponseDto([
    void updates(FinanceLedgerRefundResponseDtoBuilder b),
  ]) = _$FinanceLedgerRefundResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceLedgerRefundResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceLedgerRefundResponseDto> get serializer =>
      _$FinanceLedgerRefundResponseDtoSerializer();
}

class _$FinanceLedgerRefundResponseDtoSerializer
    implements PrimitiveSerializer<FinanceLedgerRefundResponseDto> {
  @override
  final Iterable<Type> types = const [
    FinanceLedgerRefundResponseDto,
    _$FinanceLedgerRefundResponseDto,
  ];

  @override
  final String wireName = r'FinanceLedgerRefundResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceLedgerRefundResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(FinanceLedgerRefundResponseDtoKindEnum),
    );
    yield r'origin';
    yield serializers.serialize(
      object.origin,
      specifiedType: const FullType(FinanceLedgerRefundResponseDtoOriginEnum),
    );
    yield r'settlement_id';
    yield serializers.serialize(
      object.settlementId,
      specifiedType: const FullType(String),
    );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'amount';
    yield serializers.serialize(
      object.amount,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(FinanceLedgerRefundResponseDtoStatusEnum),
    );
    yield r'destination_kind';
    yield serializers.serialize(
      object.destinationKind,
      specifiedType: const FullType(
        FinanceLedgerRefundResponseDtoDestinationKindEnum,
      ),
    );
    yield r'destination_ref';
    yield object.destinationRef == null
        ? null
        : serializers.serialize(
            object.destinationRef,
            specifiedType: const FullType.nullable(String),
          );
    yield r'custody_evidence_ref';
    yield object.custodyEvidenceRef == null
        ? null
        : serializers.serialize(
            object.custodyEvidenceRef,
            specifiedType: const FullType.nullable(String),
          );
    yield r'requested_by';
    yield object.requestedBy == null
        ? null
        : serializers.serialize(
            object.requestedBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'approved_by';
    yield object.approvedBy == null
        ? null
        : serializers.serialize(
            object.approvedBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'is_payment';
    yield serializers.serialize(
      object.isPayment,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceLedgerRefundResponseDto object, {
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
    required FinanceLedgerRefundResponseDtoBuilder result,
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
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FinanceLedgerRefundResponseDtoKindEnum,
                    ),
                  )
                  as FinanceLedgerRefundResponseDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'origin':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FinanceLedgerRefundResponseDtoOriginEnum,
                    ),
                  )
                  as FinanceLedgerRefundResponseDtoOriginEnum;
          result.origin = valueDes;
          break;
        case r'settlement_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.settlementId = valueDes;
          break;
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'amount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.amount = valueDes;
          break;
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currency = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FinanceLedgerRefundResponseDtoStatusEnum,
                    ),
                  )
                  as FinanceLedgerRefundResponseDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'destination_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FinanceLedgerRefundResponseDtoDestinationKindEnum,
                    ),
                  )
                  as FinanceLedgerRefundResponseDtoDestinationKindEnum;
          result.destinationKind = valueDes;
          break;
        case r'destination_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.destinationRef = valueDes;
          break;
        case r'custody_evidence_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.custodyEvidenceRef = valueDes;
          break;
        case r'requested_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.requestedBy = valueDes;
          break;
        case r'approved_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.approvedBy = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'is_payment':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isPayment = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceLedgerRefundResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceLedgerRefundResponseDtoBuilder();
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

class FinanceLedgerRefundResponseDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'refund')
  static const FinanceLedgerRefundResponseDtoKindEnum refund =
      _$financeLedgerRefundResponseDtoKindEnum_refund;

  static Serializer<FinanceLedgerRefundResponseDtoKindEnum> get serializer =>
      _$financeLedgerRefundResponseDtoKindEnumSerializer;

  const FinanceLedgerRefundResponseDtoKindEnum._(String name) : super(name);

  static BuiltSet<FinanceLedgerRefundResponseDtoKindEnum> get values =>
      _$financeLedgerRefundResponseDtoKindEnumValues;
  static FinanceLedgerRefundResponseDtoKindEnum valueOf(String name) =>
      _$financeLedgerRefundResponseDtoKindEnumValueOf(name);
}

class FinanceLedgerRefundResponseDtoOriginEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'manual')
  static const FinanceLedgerRefundResponseDtoOriginEnum manual =
      _$financeLedgerRefundResponseDtoOriginEnum_manual;

  static Serializer<FinanceLedgerRefundResponseDtoOriginEnum> get serializer =>
      _$financeLedgerRefundResponseDtoOriginEnumSerializer;

  const FinanceLedgerRefundResponseDtoOriginEnum._(String name) : super(name);

  static BuiltSet<FinanceLedgerRefundResponseDtoOriginEnum> get values =>
      _$financeLedgerRefundResponseDtoOriginEnumValues;
  static FinanceLedgerRefundResponseDtoOriginEnum valueOf(String name) =>
      _$financeLedgerRefundResponseDtoOriginEnumValueOf(name);
}

class FinanceLedgerRefundResponseDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'requested')
  static const FinanceLedgerRefundResponseDtoStatusEnum requested =
      _$financeLedgerRefundResponseDtoStatusEnum_requested;
  @BuiltValueEnumConst(wireName: r'applied')
  static const FinanceLedgerRefundResponseDtoStatusEnum applied =
      _$financeLedgerRefundResponseDtoStatusEnum_applied;
  @BuiltValueEnumConst(wireName: r'rejected')
  static const FinanceLedgerRefundResponseDtoStatusEnum rejected =
      _$financeLedgerRefundResponseDtoStatusEnum_rejected;

  static Serializer<FinanceLedgerRefundResponseDtoStatusEnum> get serializer =>
      _$financeLedgerRefundResponseDtoStatusEnumSerializer;

  const FinanceLedgerRefundResponseDtoStatusEnum._(String name) : super(name);

  static BuiltSet<FinanceLedgerRefundResponseDtoStatusEnum> get values =>
      _$financeLedgerRefundResponseDtoStatusEnumValues;
  static FinanceLedgerRefundResponseDtoStatusEnum valueOf(String name) =>
      _$financeLedgerRefundResponseDtoStatusEnumValueOf(name);
}

class FinanceLedgerRefundResponseDtoDestinationKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'cash')
  static const FinanceLedgerRefundResponseDtoDestinationKindEnum cash =
      _$financeLedgerRefundResponseDtoDestinationKindEnum_cash;
  @BuiltValueEnumConst(wireName: r'bank')
  static const FinanceLedgerRefundResponseDtoDestinationKindEnum bank =
      _$financeLedgerRefundResponseDtoDestinationKindEnum_bank;

  static Serializer<FinanceLedgerRefundResponseDtoDestinationKindEnum>
  get serializer =>
      _$financeLedgerRefundResponseDtoDestinationKindEnumSerializer;

  const FinanceLedgerRefundResponseDtoDestinationKindEnum._(String name)
    : super(name);

  static BuiltSet<FinanceLedgerRefundResponseDtoDestinationKindEnum>
  get values => _$financeLedgerRefundResponseDtoDestinationKindEnumValues;
  static FinanceLedgerRefundResponseDtoDestinationKindEnum valueOf(
    String name,
  ) => _$financeLedgerRefundResponseDtoDestinationKindEnumValueOf(name);
}
