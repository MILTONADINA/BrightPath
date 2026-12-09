//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_ledger_receipt_dto.g.dart';

/// FinanceLedgerReceiptDto
///
/// Properties:
/// * [settlementId]
/// * [state]
/// * [isSettled] - True only for captured or manual settlement
/// * [currency]
/// * [amount]
/// * [allocated]
/// * [returned] - Applied refunds and reversals
/// * [reserved] - Pending refunds and reversals
/// * [unallocated]
/// * [allocationPolicy] - Approved allocation policy; always null (none approved)
/// * [origin]
/// * [label] - not_settled for accepted, indeterminate or failed funds
@BuiltValue()
abstract class FinanceLedgerReceiptDto
    implements Built<FinanceLedgerReceiptDto, FinanceLedgerReceiptDtoBuilder> {
  @BuiltValueField(wireName: r'settlement_id')
  String get settlementId;

  @BuiltValueField(wireName: r'state')
  FinanceLedgerReceiptDtoStateEnum get state;
  // enum stateEnum {  accepted,  indeterminate,  captured,  manual,  failed,  };

  /// True only for captured or manual settlement
  @BuiltValueField(wireName: r'is_settled')
  bool get isSettled;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'amount')
  String get amount;

  @BuiltValueField(wireName: r'allocated')
  String get allocated;

  /// Applied refunds and reversals
  @BuiltValueField(wireName: r'returned')
  String get returned;

  /// Pending refunds and reversals
  @BuiltValueField(wireName: r'reserved')
  String get reserved;

  @BuiltValueField(wireName: r'unallocated')
  String get unallocated;

  /// Approved allocation policy; always null (none approved)
  @BuiltValueField(wireName: r'allocation_policy')
  String? get allocationPolicy;

  @BuiltValueField(wireName: r'origin')
  FinanceLedgerReceiptDtoOriginEnum get origin;
  // enum originEnum {  manual,  provider,  };

  /// not_settled for accepted, indeterminate or failed funds
  @BuiltValueField(wireName: r'label')
  FinanceLedgerReceiptDtoLabelEnum get label;
  // enum labelEnum {  settled,  not_settled,  };

  FinanceLedgerReceiptDto._();

  factory FinanceLedgerReceiptDto([
    void updates(FinanceLedgerReceiptDtoBuilder b),
  ]) = _$FinanceLedgerReceiptDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceLedgerReceiptDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceLedgerReceiptDto> get serializer =>
      _$FinanceLedgerReceiptDtoSerializer();
}

class _$FinanceLedgerReceiptDtoSerializer
    implements PrimitiveSerializer<FinanceLedgerReceiptDto> {
  @override
  final Iterable<Type> types = const [
    FinanceLedgerReceiptDto,
    _$FinanceLedgerReceiptDto,
  ];

  @override
  final String wireName = r'FinanceLedgerReceiptDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceLedgerReceiptDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'settlement_id';
    yield serializers.serialize(
      object.settlementId,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(FinanceLedgerReceiptDtoStateEnum),
    );
    yield r'is_settled';
    yield serializers.serialize(
      object.isSettled,
      specifiedType: const FullType(bool),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'amount';
    yield serializers.serialize(
      object.amount,
      specifiedType: const FullType(String),
    );
    yield r'allocated';
    yield serializers.serialize(
      object.allocated,
      specifiedType: const FullType(String),
    );
    yield r'returned';
    yield serializers.serialize(
      object.returned,
      specifiedType: const FullType(String),
    );
    yield r'reserved';
    yield serializers.serialize(
      object.reserved,
      specifiedType: const FullType(String),
    );
    yield r'unallocated';
    yield serializers.serialize(
      object.unallocated,
      specifiedType: const FullType(String),
    );
    yield r'allocation_policy';
    yield object.allocationPolicy == null
        ? null
        : serializers.serialize(
            object.allocationPolicy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'origin';
    yield serializers.serialize(
      object.origin,
      specifiedType: const FullType(FinanceLedgerReceiptDtoOriginEnum),
    );
    yield r'label';
    yield serializers.serialize(
      object.label,
      specifiedType: const FullType(FinanceLedgerReceiptDtoLabelEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceLedgerReceiptDto object, {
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
    required FinanceLedgerReceiptDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'settlement_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.settlementId = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FinanceLedgerReceiptDtoStateEnum,
                    ),
                  )
                  as FinanceLedgerReceiptDtoStateEnum;
          result.state = valueDes;
          break;
        case r'is_settled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isSettled = valueDes;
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
        case r'amount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.amount = valueDes;
          break;
        case r'allocated':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.allocated = valueDes;
          break;
        case r'returned':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.returned = valueDes;
          break;
        case r'reserved':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reserved = valueDes;
          break;
        case r'unallocated':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.unallocated = valueDes;
          break;
        case r'allocation_policy':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.allocationPolicy = valueDes;
          break;
        case r'origin':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FinanceLedgerReceiptDtoOriginEnum,
                    ),
                  )
                  as FinanceLedgerReceiptDtoOriginEnum;
          result.origin = valueDes;
          break;
        case r'label':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FinanceLedgerReceiptDtoLabelEnum,
                    ),
                  )
                  as FinanceLedgerReceiptDtoLabelEnum;
          result.label = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceLedgerReceiptDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceLedgerReceiptDtoBuilder();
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

class FinanceLedgerReceiptDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'accepted')
  static const FinanceLedgerReceiptDtoStateEnum accepted =
      _$financeLedgerReceiptDtoStateEnum_accepted;
  @BuiltValueEnumConst(wireName: r'indeterminate')
  static const FinanceLedgerReceiptDtoStateEnum indeterminate =
      _$financeLedgerReceiptDtoStateEnum_indeterminate;
  @BuiltValueEnumConst(wireName: r'captured')
  static const FinanceLedgerReceiptDtoStateEnum captured =
      _$financeLedgerReceiptDtoStateEnum_captured;
  @BuiltValueEnumConst(wireName: r'manual')
  static const FinanceLedgerReceiptDtoStateEnum manual =
      _$financeLedgerReceiptDtoStateEnum_manual;
  @BuiltValueEnumConst(wireName: r'failed')
  static const FinanceLedgerReceiptDtoStateEnum failed =
      _$financeLedgerReceiptDtoStateEnum_failed;

  static Serializer<FinanceLedgerReceiptDtoStateEnum> get serializer =>
      _$financeLedgerReceiptDtoStateEnumSerializer;

  const FinanceLedgerReceiptDtoStateEnum._(String name) : super(name);

  static BuiltSet<FinanceLedgerReceiptDtoStateEnum> get values =>
      _$financeLedgerReceiptDtoStateEnumValues;
  static FinanceLedgerReceiptDtoStateEnum valueOf(String name) =>
      _$financeLedgerReceiptDtoStateEnumValueOf(name);
}

class FinanceLedgerReceiptDtoOriginEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'manual')
  static const FinanceLedgerReceiptDtoOriginEnum manual =
      _$financeLedgerReceiptDtoOriginEnum_manual;
  @BuiltValueEnumConst(wireName: r'provider')
  static const FinanceLedgerReceiptDtoOriginEnum provider =
      _$financeLedgerReceiptDtoOriginEnum_provider;

  static Serializer<FinanceLedgerReceiptDtoOriginEnum> get serializer =>
      _$financeLedgerReceiptDtoOriginEnumSerializer;

  const FinanceLedgerReceiptDtoOriginEnum._(String name) : super(name);

  static BuiltSet<FinanceLedgerReceiptDtoOriginEnum> get values =>
      _$financeLedgerReceiptDtoOriginEnumValues;
  static FinanceLedgerReceiptDtoOriginEnum valueOf(String name) =>
      _$financeLedgerReceiptDtoOriginEnumValueOf(name);
}

class FinanceLedgerReceiptDtoLabelEnum extends EnumClass {
  /// not_settled for accepted, indeterminate or failed funds
  @BuiltValueEnumConst(wireName: r'settled')
  static const FinanceLedgerReceiptDtoLabelEnum settled =
      _$financeLedgerReceiptDtoLabelEnum_settled;

  /// not_settled for accepted, indeterminate or failed funds
  @BuiltValueEnumConst(wireName: r'not_settled')
  static const FinanceLedgerReceiptDtoLabelEnum notSettled =
      _$financeLedgerReceiptDtoLabelEnum_notSettled;

  static Serializer<FinanceLedgerReceiptDtoLabelEnum> get serializer =>
      _$financeLedgerReceiptDtoLabelEnumSerializer;

  const FinanceLedgerReceiptDtoLabelEnum._(String name) : super(name);

  static BuiltSet<FinanceLedgerReceiptDtoLabelEnum> get values =>
      _$financeLedgerReceiptDtoLabelEnumValues;
  static FinanceLedgerReceiptDtoLabelEnum valueOf(String name) =>
      _$financeLedgerReceiptDtoLabelEnumValueOf(name);
}
