//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_ledger_adjustment_decision_dto.g.dart';

/// FinanceLedgerAdjustmentDecisionDto
///
/// Properties:
/// * [intentId] - Decision intent id
/// * [decision]
@BuiltValue()
abstract class FinanceLedgerAdjustmentDecisionDto
    implements
        Built<
          FinanceLedgerAdjustmentDecisionDto,
          FinanceLedgerAdjustmentDecisionDtoBuilder
        > {
  /// Decision intent id
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'decision')
  FinanceLedgerAdjustmentDecisionDtoDecisionEnum get decision;
  // enum decisionEnum {  apply,  reject,  };

  FinanceLedgerAdjustmentDecisionDto._();

  factory FinanceLedgerAdjustmentDecisionDto([
    void updates(FinanceLedgerAdjustmentDecisionDtoBuilder b),
  ]) = _$FinanceLedgerAdjustmentDecisionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceLedgerAdjustmentDecisionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceLedgerAdjustmentDecisionDto> get serializer =>
      _$FinanceLedgerAdjustmentDecisionDtoSerializer();
}

class _$FinanceLedgerAdjustmentDecisionDtoSerializer
    implements PrimitiveSerializer<FinanceLedgerAdjustmentDecisionDto> {
  @override
  final Iterable<Type> types = const [
    FinanceLedgerAdjustmentDecisionDto,
    _$FinanceLedgerAdjustmentDecisionDto,
  ];

  @override
  final String wireName = r'FinanceLedgerAdjustmentDecisionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceLedgerAdjustmentDecisionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'decision';
    yield serializers.serialize(
      object.decision,
      specifiedType: const FullType(
        FinanceLedgerAdjustmentDecisionDtoDecisionEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceLedgerAdjustmentDecisionDto object, {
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
    required FinanceLedgerAdjustmentDecisionDtoBuilder result,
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
        case r'decision':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FinanceLedgerAdjustmentDecisionDtoDecisionEnum,
                    ),
                  )
                  as FinanceLedgerAdjustmentDecisionDtoDecisionEnum;
          result.decision = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceLedgerAdjustmentDecisionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceLedgerAdjustmentDecisionDtoBuilder();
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

class FinanceLedgerAdjustmentDecisionDtoDecisionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'apply')
  static const FinanceLedgerAdjustmentDecisionDtoDecisionEnum apply =
      _$financeLedgerAdjustmentDecisionDtoDecisionEnum_apply;
  @BuiltValueEnumConst(wireName: r'reject')
  static const FinanceLedgerAdjustmentDecisionDtoDecisionEnum reject =
      _$financeLedgerAdjustmentDecisionDtoDecisionEnum_reject;

  static Serializer<FinanceLedgerAdjustmentDecisionDtoDecisionEnum>
  get serializer => _$financeLedgerAdjustmentDecisionDtoDecisionEnumSerializer;

  const FinanceLedgerAdjustmentDecisionDtoDecisionEnum._(String name)
    : super(name);

  static BuiltSet<FinanceLedgerAdjustmentDecisionDtoDecisionEnum> get values =>
      _$financeLedgerAdjustmentDecisionDtoDecisionEnumValues;
  static FinanceLedgerAdjustmentDecisionDtoDecisionEnum valueOf(String name) =>
      _$financeLedgerAdjustmentDecisionDtoDecisionEnumValueOf(name);
}
