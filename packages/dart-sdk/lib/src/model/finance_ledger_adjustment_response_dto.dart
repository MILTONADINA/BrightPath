//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_ledger_adjustment_response_dto.g.dart';

/// FinanceLedgerAdjustmentResponseDto
///
/// Properties:
/// * [id]
/// * [kind]
/// * [origin]
/// * [obligationId]
/// * [settlementId]
/// * [amount]
/// * [currency]
/// * [status]
/// * [correctionOf]
/// * [version]
/// * [isPayment] - Always false: a credit or reversal is never cash or provider settlement
@BuiltValue()
abstract class FinanceLedgerAdjustmentResponseDto
    implements
        Built<
          FinanceLedgerAdjustmentResponseDto,
          FinanceLedgerAdjustmentResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'kind')
  FinanceLedgerAdjustmentResponseDtoKindEnum get kind;
  // enum kindEnum {  credit,  waiver,  refund,  reversal,  };

  @BuiltValueField(wireName: r'origin')
  FinanceLedgerAdjustmentResponseDtoOriginEnum get origin;
  // enum originEnum {  manual,  provider,  credit_note,  };

  @BuiltValueField(wireName: r'obligation_id')
  String? get obligationId;

  @BuiltValueField(wireName: r'settlement_id')
  String? get settlementId;

  @BuiltValueField(wireName: r'amount')
  String get amount;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'status')
  FinanceLedgerAdjustmentResponseDtoStatusEnum get status;
  // enum statusEnum {  requested,  applied,  rejected,  };

  @BuiltValueField(wireName: r'correction_of')
  String? get correctionOf;

  @BuiltValueField(wireName: r'version')
  num get version;

  /// Always false: a credit or reversal is never cash or provider settlement
  @BuiltValueField(wireName: r'is_payment')
  bool get isPayment;

  FinanceLedgerAdjustmentResponseDto._();

  factory FinanceLedgerAdjustmentResponseDto([
    void updates(FinanceLedgerAdjustmentResponseDtoBuilder b),
  ]) = _$FinanceLedgerAdjustmentResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceLedgerAdjustmentResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceLedgerAdjustmentResponseDto> get serializer =>
      _$FinanceLedgerAdjustmentResponseDtoSerializer();
}

class _$FinanceLedgerAdjustmentResponseDtoSerializer
    implements PrimitiveSerializer<FinanceLedgerAdjustmentResponseDto> {
  @override
  final Iterable<Type> types = const [
    FinanceLedgerAdjustmentResponseDto,
    _$FinanceLedgerAdjustmentResponseDto,
  ];

  @override
  final String wireName = r'FinanceLedgerAdjustmentResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceLedgerAdjustmentResponseDto object, {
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
      specifiedType: const FullType(FinanceLedgerAdjustmentResponseDtoKindEnum),
    );
    yield r'origin';
    yield serializers.serialize(
      object.origin,
      specifiedType: const FullType(
        FinanceLedgerAdjustmentResponseDtoOriginEnum,
      ),
    );
    yield r'obligation_id';
    yield object.obligationId == null
        ? null
        : serializers.serialize(
            object.obligationId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'settlement_id';
    yield object.settlementId == null
        ? null
        : serializers.serialize(
            object.settlementId,
            specifiedType: const FullType.nullable(String),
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
      specifiedType: const FullType(
        FinanceLedgerAdjustmentResponseDtoStatusEnum,
      ),
    );
    yield r'correction_of';
    yield object.correctionOf == null
        ? null
        : serializers.serialize(
            object.correctionOf,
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
    FinanceLedgerAdjustmentResponseDto object, {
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
    required FinanceLedgerAdjustmentResponseDtoBuilder result,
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
                      FinanceLedgerAdjustmentResponseDtoKindEnum,
                    ),
                  )
                  as FinanceLedgerAdjustmentResponseDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'origin':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FinanceLedgerAdjustmentResponseDtoOriginEnum,
                    ),
                  )
                  as FinanceLedgerAdjustmentResponseDtoOriginEnum;
          result.origin = valueDes;
          break;
        case r'obligation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.obligationId = valueDes;
          break;
        case r'settlement_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.settlementId = valueDes;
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
                      FinanceLedgerAdjustmentResponseDtoStatusEnum,
                    ),
                  )
                  as FinanceLedgerAdjustmentResponseDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'correction_of':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.correctionOf = valueDes;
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
  FinanceLedgerAdjustmentResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceLedgerAdjustmentResponseDtoBuilder();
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

class FinanceLedgerAdjustmentResponseDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'credit')
  static const FinanceLedgerAdjustmentResponseDtoKindEnum credit =
      _$financeLedgerAdjustmentResponseDtoKindEnum_credit;
  @BuiltValueEnumConst(wireName: r'waiver')
  static const FinanceLedgerAdjustmentResponseDtoKindEnum waiver =
      _$financeLedgerAdjustmentResponseDtoKindEnum_waiver;
  @BuiltValueEnumConst(wireName: r'refund')
  static const FinanceLedgerAdjustmentResponseDtoKindEnum refund =
      _$financeLedgerAdjustmentResponseDtoKindEnum_refund;
  @BuiltValueEnumConst(wireName: r'reversal')
  static const FinanceLedgerAdjustmentResponseDtoKindEnum reversal =
      _$financeLedgerAdjustmentResponseDtoKindEnum_reversal;

  static Serializer<FinanceLedgerAdjustmentResponseDtoKindEnum>
  get serializer => _$financeLedgerAdjustmentResponseDtoKindEnumSerializer;

  const FinanceLedgerAdjustmentResponseDtoKindEnum._(String name) : super(name);

  static BuiltSet<FinanceLedgerAdjustmentResponseDtoKindEnum> get values =>
      _$financeLedgerAdjustmentResponseDtoKindEnumValues;
  static FinanceLedgerAdjustmentResponseDtoKindEnum valueOf(String name) =>
      _$financeLedgerAdjustmentResponseDtoKindEnumValueOf(name);
}

class FinanceLedgerAdjustmentResponseDtoOriginEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'manual')
  static const FinanceLedgerAdjustmentResponseDtoOriginEnum manual =
      _$financeLedgerAdjustmentResponseDtoOriginEnum_manual;
  @BuiltValueEnumConst(wireName: r'provider')
  static const FinanceLedgerAdjustmentResponseDtoOriginEnum provider =
      _$financeLedgerAdjustmentResponseDtoOriginEnum_provider;
  @BuiltValueEnumConst(wireName: r'credit_note')
  static const FinanceLedgerAdjustmentResponseDtoOriginEnum creditNote =
      _$financeLedgerAdjustmentResponseDtoOriginEnum_creditNote;

  static Serializer<FinanceLedgerAdjustmentResponseDtoOriginEnum>
  get serializer => _$financeLedgerAdjustmentResponseDtoOriginEnumSerializer;

  const FinanceLedgerAdjustmentResponseDtoOriginEnum._(String name)
    : super(name);

  static BuiltSet<FinanceLedgerAdjustmentResponseDtoOriginEnum> get values =>
      _$financeLedgerAdjustmentResponseDtoOriginEnumValues;
  static FinanceLedgerAdjustmentResponseDtoOriginEnum valueOf(String name) =>
      _$financeLedgerAdjustmentResponseDtoOriginEnumValueOf(name);
}

class FinanceLedgerAdjustmentResponseDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'requested')
  static const FinanceLedgerAdjustmentResponseDtoStatusEnum requested =
      _$financeLedgerAdjustmentResponseDtoStatusEnum_requested;
  @BuiltValueEnumConst(wireName: r'applied')
  static const FinanceLedgerAdjustmentResponseDtoStatusEnum applied =
      _$financeLedgerAdjustmentResponseDtoStatusEnum_applied;
  @BuiltValueEnumConst(wireName: r'rejected')
  static const FinanceLedgerAdjustmentResponseDtoStatusEnum rejected =
      _$financeLedgerAdjustmentResponseDtoStatusEnum_rejected;

  static Serializer<FinanceLedgerAdjustmentResponseDtoStatusEnum>
  get serializer => _$financeLedgerAdjustmentResponseDtoStatusEnumSerializer;

  const FinanceLedgerAdjustmentResponseDtoStatusEnum._(String name)
    : super(name);

  static BuiltSet<FinanceLedgerAdjustmentResponseDtoStatusEnum> get values =>
      _$financeLedgerAdjustmentResponseDtoStatusEnumValues;
  static FinanceLedgerAdjustmentResponseDtoStatusEnum valueOf(String name) =>
      _$financeLedgerAdjustmentResponseDtoStatusEnumValueOf(name);
}
