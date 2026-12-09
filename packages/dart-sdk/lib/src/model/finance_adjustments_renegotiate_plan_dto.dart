//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/finance_adjustments_plan_installment_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_adjustments_renegotiate_plan_dto.g.dart';

/// FinanceAdjustmentsRenegotiatePlanDto
///
/// Properties:
/// * [intentId]
/// * [installments]
@BuiltValue()
abstract class FinanceAdjustmentsRenegotiatePlanDto
    implements
        Built<
          FinanceAdjustmentsRenegotiatePlanDto,
          FinanceAdjustmentsRenegotiatePlanDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'installments')
  BuiltList<FinanceAdjustmentsPlanInstallmentDto> get installments;

  FinanceAdjustmentsRenegotiatePlanDto._();

  factory FinanceAdjustmentsRenegotiatePlanDto([
    void updates(FinanceAdjustmentsRenegotiatePlanDtoBuilder b),
  ]) = _$FinanceAdjustmentsRenegotiatePlanDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceAdjustmentsRenegotiatePlanDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceAdjustmentsRenegotiatePlanDto> get serializer =>
      _$FinanceAdjustmentsRenegotiatePlanDtoSerializer();
}

class _$FinanceAdjustmentsRenegotiatePlanDtoSerializer
    implements PrimitiveSerializer<FinanceAdjustmentsRenegotiatePlanDto> {
  @override
  final Iterable<Type> types = const [
    FinanceAdjustmentsRenegotiatePlanDto,
    _$FinanceAdjustmentsRenegotiatePlanDto,
  ];

  @override
  final String wireName = r'FinanceAdjustmentsRenegotiatePlanDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceAdjustmentsRenegotiatePlanDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'installments';
    yield serializers.serialize(
      object.installments,
      specifiedType: const FullType(BuiltList, [
        FullType(FinanceAdjustmentsPlanInstallmentDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceAdjustmentsRenegotiatePlanDto object, {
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
    required FinanceAdjustmentsRenegotiatePlanDtoBuilder result,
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
        case r'installments':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(FinanceAdjustmentsPlanInstallmentDto),
                    ]),
                  )
                  as BuiltList<FinanceAdjustmentsPlanInstallmentDto>;
          result.installments.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceAdjustmentsRenegotiatePlanDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceAdjustmentsRenegotiatePlanDtoBuilder();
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
