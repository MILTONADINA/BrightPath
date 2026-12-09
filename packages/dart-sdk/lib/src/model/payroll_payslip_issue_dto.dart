//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'payroll_payslip_issue_dto.g.dart';

/// PayrollPayslipIssueDto
///
/// Properties:
/// * [intentId] - Idempotency intent (intent_id); a repeat returns the payslips already issued for this calculation
@BuiltValue()
abstract class PayrollPayslipIssueDto
    implements Built<PayrollPayslipIssueDto, PayrollPayslipIssueDtoBuilder> {
  /// Idempotency intent (intent_id); a repeat returns the payslips already issued for this calculation
  @BuiltValueField(wireName: r'intentId')
  String get intentId;

  PayrollPayslipIssueDto._();

  factory PayrollPayslipIssueDto([
    void updates(PayrollPayslipIssueDtoBuilder b),
  ]) = _$PayrollPayslipIssueDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PayrollPayslipIssueDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PayrollPayslipIssueDto> get serializer =>
      _$PayrollPayslipIssueDtoSerializer();
}

class _$PayrollPayslipIssueDtoSerializer
    implements PrimitiveSerializer<PayrollPayslipIssueDto> {
  @override
  final Iterable<Type> types = const [
    PayrollPayslipIssueDto,
    _$PayrollPayslipIssueDto,
  ];

  @override
  final String wireName = r'PayrollPayslipIssueDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PayrollPayslipIssueDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intentId';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PayrollPayslipIssueDto object, {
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
    required PayrollPayslipIssueDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intentId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PayrollPayslipIssueDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PayrollPayslipIssueDtoBuilder();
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
