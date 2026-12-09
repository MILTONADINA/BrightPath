//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_ledger_allocation_response_dto.g.dart';

/// FinanceLedgerAllocationResponseDto
///
/// Properties:
/// * [id]
/// * [settlementId]
/// * [obligationId]
/// * [kind]
/// * [amount]
/// * [currency]
/// * [intentId]
/// * [causeAdjustmentId] - Reversal that caused an unwind; null for an allocation
/// * [createdAt]
@BuiltValue()
abstract class FinanceLedgerAllocationResponseDto
    implements
        Built<
          FinanceLedgerAllocationResponseDto,
          FinanceLedgerAllocationResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'settlement_id')
  String get settlementId;

  @BuiltValueField(wireName: r'obligation_id')
  String get obligationId;

  @BuiltValueField(wireName: r'kind')
  FinanceLedgerAllocationResponseDtoKindEnum get kind;
  // enum kindEnum {  allocate,  unwind,  };

  @BuiltValueField(wireName: r'amount')
  String get amount;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Reversal that caused an unwind; null for an allocation
  @BuiltValueField(wireName: r'cause_adjustment_id')
  String? get causeAdjustmentId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  FinanceLedgerAllocationResponseDto._();

  factory FinanceLedgerAllocationResponseDto([
    void updates(FinanceLedgerAllocationResponseDtoBuilder b),
  ]) = _$FinanceLedgerAllocationResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceLedgerAllocationResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceLedgerAllocationResponseDto> get serializer =>
      _$FinanceLedgerAllocationResponseDtoSerializer();
}

class _$FinanceLedgerAllocationResponseDtoSerializer
    implements PrimitiveSerializer<FinanceLedgerAllocationResponseDto> {
  @override
  final Iterable<Type> types = const [
    FinanceLedgerAllocationResponseDto,
    _$FinanceLedgerAllocationResponseDto,
  ];

  @override
  final String wireName = r'FinanceLedgerAllocationResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceLedgerAllocationResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'settlement_id';
    yield serializers.serialize(
      object.settlementId,
      specifiedType: const FullType(String),
    );
    yield r'obligation_id';
    yield serializers.serialize(
      object.obligationId,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(FinanceLedgerAllocationResponseDtoKindEnum),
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
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'cause_adjustment_id';
    yield object.causeAdjustmentId == null
        ? null
        : serializers.serialize(
            object.causeAdjustmentId,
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
    FinanceLedgerAllocationResponseDto object, {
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
    required FinanceLedgerAllocationResponseDtoBuilder result,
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
        case r'settlement_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.settlementId = valueDes;
          break;
        case r'obligation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.obligationId = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FinanceLedgerAllocationResponseDtoKindEnum,
                    ),
                  )
                  as FinanceLedgerAllocationResponseDtoKindEnum;
          result.kind = valueDes;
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
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'cause_adjustment_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.causeAdjustmentId = valueDes;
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
  FinanceLedgerAllocationResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceLedgerAllocationResponseDtoBuilder();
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

class FinanceLedgerAllocationResponseDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'allocate')
  static const FinanceLedgerAllocationResponseDtoKindEnum allocate =
      _$financeLedgerAllocationResponseDtoKindEnum_allocate;
  @BuiltValueEnumConst(wireName: r'unwind')
  static const FinanceLedgerAllocationResponseDtoKindEnum unwind =
      _$financeLedgerAllocationResponseDtoKindEnum_unwind;

  static Serializer<FinanceLedgerAllocationResponseDtoKindEnum>
  get serializer => _$financeLedgerAllocationResponseDtoKindEnumSerializer;

  const FinanceLedgerAllocationResponseDtoKindEnum._(String name) : super(name);

  static BuiltSet<FinanceLedgerAllocationResponseDtoKindEnum> get values =>
      _$financeLedgerAllocationResponseDtoKindEnumValues;
  static FinanceLedgerAllocationResponseDtoKindEnum valueOf(String name) =>
      _$financeLedgerAllocationResponseDtoKindEnumValueOf(name);
}
