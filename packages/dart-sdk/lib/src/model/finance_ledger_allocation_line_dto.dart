//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_ledger_allocation_line_dto.g.dart';

/// FinanceLedgerAllocationLineDto
///
/// Properties:
/// * [obligationId] - Obligation (invoice) id
/// * [amount]
@BuiltValue()
abstract class FinanceLedgerAllocationLineDto
    implements
        Built<
          FinanceLedgerAllocationLineDto,
          FinanceLedgerAllocationLineDtoBuilder
        > {
  /// Obligation (invoice) id
  @BuiltValueField(wireName: r'obligation_id')
  String get obligationId;

  @BuiltValueField(wireName: r'amount')
  String get amount;

  FinanceLedgerAllocationLineDto._();

  factory FinanceLedgerAllocationLineDto([
    void updates(FinanceLedgerAllocationLineDtoBuilder b),
  ]) = _$FinanceLedgerAllocationLineDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceLedgerAllocationLineDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceLedgerAllocationLineDto> get serializer =>
      _$FinanceLedgerAllocationLineDtoSerializer();
}

class _$FinanceLedgerAllocationLineDtoSerializer
    implements PrimitiveSerializer<FinanceLedgerAllocationLineDto> {
  @override
  final Iterable<Type> types = const [
    FinanceLedgerAllocationLineDto,
    _$FinanceLedgerAllocationLineDto,
  ];

  @override
  final String wireName = r'FinanceLedgerAllocationLineDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceLedgerAllocationLineDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'obligation_id';
    yield serializers.serialize(
      object.obligationId,
      specifiedType: const FullType(String),
    );
    yield r'amount';
    yield serializers.serialize(
      object.amount,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceLedgerAllocationLineDto object, {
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
    required FinanceLedgerAllocationLineDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'obligation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.obligationId = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceLedgerAllocationLineDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceLedgerAllocationLineDtoBuilder();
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
