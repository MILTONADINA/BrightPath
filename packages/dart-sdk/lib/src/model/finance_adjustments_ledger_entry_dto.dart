//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_adjustments_ledger_entry_dto.g.dart';

/// FinanceAdjustmentsLedgerEntryDto
///
/// Properties:
/// * [account]
/// * [amountMinor]
@BuiltValue()
abstract class FinanceAdjustmentsLedgerEntryDto
    implements
        Built<
          FinanceAdjustmentsLedgerEntryDto,
          FinanceAdjustmentsLedgerEntryDtoBuilder
        > {
  @BuiltValueField(wireName: r'account')
  String get account;

  @BuiltValueField(wireName: r'amount_minor')
  String get amountMinor;

  FinanceAdjustmentsLedgerEntryDto._();

  factory FinanceAdjustmentsLedgerEntryDto([
    void updates(FinanceAdjustmentsLedgerEntryDtoBuilder b),
  ]) = _$FinanceAdjustmentsLedgerEntryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceAdjustmentsLedgerEntryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceAdjustmentsLedgerEntryDto> get serializer =>
      _$FinanceAdjustmentsLedgerEntryDtoSerializer();
}

class _$FinanceAdjustmentsLedgerEntryDtoSerializer
    implements PrimitiveSerializer<FinanceAdjustmentsLedgerEntryDto> {
  @override
  final Iterable<Type> types = const [
    FinanceAdjustmentsLedgerEntryDto,
    _$FinanceAdjustmentsLedgerEntryDto,
  ];

  @override
  final String wireName = r'FinanceAdjustmentsLedgerEntryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceAdjustmentsLedgerEntryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'account';
    yield serializers.serialize(
      object.account,
      specifiedType: const FullType(String),
    );
    yield r'amount_minor';
    yield serializers.serialize(
      object.amountMinor,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceAdjustmentsLedgerEntryDto object, {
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
    required FinanceAdjustmentsLedgerEntryDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'account':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.account = valueDes;
          break;
        case r'amount_minor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.amountMinor = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceAdjustmentsLedgerEntryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceAdjustmentsLedgerEntryDtoBuilder();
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
