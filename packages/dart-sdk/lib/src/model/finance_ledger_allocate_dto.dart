//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/finance_ledger_allocation_line_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_ledger_allocate_dto.g.dart';

/// FinanceLedgerAllocateDto
///
/// Properties:
/// * [intentId] - Client intent id (ZERO_OR_ONE); a replay returns the prior allocation
/// * [currency]
/// * [lines]
@BuiltValue()
abstract class FinanceLedgerAllocateDto
    implements
        Built<FinanceLedgerAllocateDto, FinanceLedgerAllocateDtoBuilder> {
  /// Client intent id (ZERO_OR_ONE); a replay returns the prior allocation
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'lines')
  BuiltList<FinanceLedgerAllocationLineDto> get lines;

  FinanceLedgerAllocateDto._();

  factory FinanceLedgerAllocateDto([
    void updates(FinanceLedgerAllocateDtoBuilder b),
  ]) = _$FinanceLedgerAllocateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceLedgerAllocateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceLedgerAllocateDto> get serializer =>
      _$FinanceLedgerAllocateDtoSerializer();
}

class _$FinanceLedgerAllocateDtoSerializer
    implements PrimitiveSerializer<FinanceLedgerAllocateDto> {
  @override
  final Iterable<Type> types = const [
    FinanceLedgerAllocateDto,
    _$FinanceLedgerAllocateDto,
  ];

  @override
  final String wireName = r'FinanceLedgerAllocateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceLedgerAllocateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'lines';
    yield serializers.serialize(
      object.lines,
      specifiedType: const FullType(BuiltList, [
        FullType(FinanceLedgerAllocationLineDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceLedgerAllocateDto object, {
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
    required FinanceLedgerAllocateDtoBuilder result,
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
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currency = valueDes;
          break;
        case r'lines':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(FinanceLedgerAllocationLineDto),
                    ]),
                  )
                  as BuiltList<FinanceLedgerAllocationLineDto>;
          result.lines.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceLedgerAllocateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceLedgerAllocateDtoBuilder();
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
