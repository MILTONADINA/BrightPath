//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_ledger_unwind_line_dto.g.dart';

/// FinanceLedgerUnwindLineDto
///
/// Properties:
/// * [obligationId] - Obligation whose allocation is unwound
/// * [amount]
@BuiltValue()
abstract class FinanceLedgerUnwindLineDto
    implements
        Built<FinanceLedgerUnwindLineDto, FinanceLedgerUnwindLineDtoBuilder> {
  /// Obligation whose allocation is unwound
  @BuiltValueField(wireName: r'obligation_id')
  String get obligationId;

  @BuiltValueField(wireName: r'amount')
  String get amount;

  FinanceLedgerUnwindLineDto._();

  factory FinanceLedgerUnwindLineDto([
    void updates(FinanceLedgerUnwindLineDtoBuilder b),
  ]) = _$FinanceLedgerUnwindLineDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceLedgerUnwindLineDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceLedgerUnwindLineDto> get serializer =>
      _$FinanceLedgerUnwindLineDtoSerializer();
}

class _$FinanceLedgerUnwindLineDtoSerializer
    implements PrimitiveSerializer<FinanceLedgerUnwindLineDto> {
  @override
  final Iterable<Type> types = const [
    FinanceLedgerUnwindLineDto,
    _$FinanceLedgerUnwindLineDto,
  ];

  @override
  final String wireName = r'FinanceLedgerUnwindLineDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceLedgerUnwindLineDto object, {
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
    FinanceLedgerUnwindLineDto object, {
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
    required FinanceLedgerUnwindLineDtoBuilder result,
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
  FinanceLedgerUnwindLineDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceLedgerUnwindLineDtoBuilder();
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
