//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/staff_payroll_unresolved_amount_dto.dart';
import 'package:brightpath_api/src/model/staff_payroll_currency_total_dto.dart';
import 'package:brightpath_api/src/model/staff_payroll_instruction_state_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'staff_payroll_payment_summary_response_dto.g.dart';

/// StaffPayrollPaymentSummaryResponseDto
///
/// Properties:
/// * [currencies]
/// * [unresolved]
/// * [instructions]
@BuiltValue()
abstract class StaffPayrollPaymentSummaryResponseDto
    implements
        Built<
          StaffPayrollPaymentSummaryResponseDto,
          StaffPayrollPaymentSummaryResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'currencies')
  BuiltList<StaffPayrollCurrencyTotalDto> get currencies;

  @BuiltValueField(wireName: r'unresolved')
  BuiltList<StaffPayrollUnresolvedAmountDto> get unresolved;

  @BuiltValueField(wireName: r'instructions')
  BuiltList<StaffPayrollInstructionStateDto> get instructions;

  StaffPayrollPaymentSummaryResponseDto._();

  factory StaffPayrollPaymentSummaryResponseDto([
    void updates(StaffPayrollPaymentSummaryResponseDtoBuilder b),
  ]) = _$StaffPayrollPaymentSummaryResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StaffPayrollPaymentSummaryResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StaffPayrollPaymentSummaryResponseDto> get serializer =>
      _$StaffPayrollPaymentSummaryResponseDtoSerializer();
}

class _$StaffPayrollPaymentSummaryResponseDtoSerializer
    implements PrimitiveSerializer<StaffPayrollPaymentSummaryResponseDto> {
  @override
  final Iterable<Type> types = const [
    StaffPayrollPaymentSummaryResponseDto,
    _$StaffPayrollPaymentSummaryResponseDto,
  ];

  @override
  final String wireName = r'StaffPayrollPaymentSummaryResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StaffPayrollPaymentSummaryResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'currencies';
    yield serializers.serialize(
      object.currencies,
      specifiedType: const FullType(BuiltList, [
        FullType(StaffPayrollCurrencyTotalDto),
      ]),
    );
    yield r'unresolved';
    yield serializers.serialize(
      object.unresolved,
      specifiedType: const FullType(BuiltList, [
        FullType(StaffPayrollUnresolvedAmountDto),
      ]),
    );
    yield r'instructions';
    yield serializers.serialize(
      object.instructions,
      specifiedType: const FullType(BuiltList, [
        FullType(StaffPayrollInstructionStateDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StaffPayrollPaymentSummaryResponseDto object, {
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
    required StaffPayrollPaymentSummaryResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'currencies':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(StaffPayrollCurrencyTotalDto),
                    ]),
                  )
                  as BuiltList<StaffPayrollCurrencyTotalDto>;
          result.currencies.replace(valueDes);
          break;
        case r'unresolved':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(StaffPayrollUnresolvedAmountDto),
                    ]),
                  )
                  as BuiltList<StaffPayrollUnresolvedAmountDto>;
          result.unresolved.replace(valueDes);
          break;
        case r'instructions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(StaffPayrollInstructionStateDto),
                    ]),
                  )
                  as BuiltList<StaffPayrollInstructionStateDto>;
          result.instructions.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StaffPayrollPaymentSummaryResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StaffPayrollPaymentSummaryResponseDtoBuilder();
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
