//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'payroll_payslip_line_response_dto.g.dart';

/// PayrollPayslipLineResponseDto
///
/// Properties:
/// * [kind]
/// * [amount] - Exact decimal string
/// * [ruleId]
/// * [sourceRef]
@BuiltValue()
abstract class PayrollPayslipLineResponseDto
    implements
        Built<
          PayrollPayslipLineResponseDto,
          PayrollPayslipLineResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'kind')
  PayrollPayslipLineResponseDtoKindEnum get kind;
  // enum kindEnum {  EARNING,  DEDUCTION,  TAX,  EMPLOYER_CONTRIBUTION,  NET,  };

  /// Exact decimal string
  @BuiltValueField(wireName: r'amount')
  String get amount;

  @BuiltValueField(wireName: r'ruleId')
  String? get ruleId;

  @BuiltValueField(wireName: r'sourceRef')
  String get sourceRef;

  PayrollPayslipLineResponseDto._();

  factory PayrollPayslipLineResponseDto([
    void updates(PayrollPayslipLineResponseDtoBuilder b),
  ]) = _$PayrollPayslipLineResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PayrollPayslipLineResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PayrollPayslipLineResponseDto> get serializer =>
      _$PayrollPayslipLineResponseDtoSerializer();
}

class _$PayrollPayslipLineResponseDtoSerializer
    implements PrimitiveSerializer<PayrollPayslipLineResponseDto> {
  @override
  final Iterable<Type> types = const [
    PayrollPayslipLineResponseDto,
    _$PayrollPayslipLineResponseDto,
  ];

  @override
  final String wireName = r'PayrollPayslipLineResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PayrollPayslipLineResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(PayrollPayslipLineResponseDtoKindEnum),
    );
    yield r'amount';
    yield serializers.serialize(
      object.amount,
      specifiedType: const FullType(String),
    );
    yield r'ruleId';
    yield object.ruleId == null
        ? null
        : serializers.serialize(
            object.ruleId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'sourceRef';
    yield serializers.serialize(
      object.sourceRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PayrollPayslipLineResponseDto object, {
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
    required PayrollPayslipLineResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PayrollPayslipLineResponseDtoKindEnum,
                    ),
                  )
                  as PayrollPayslipLineResponseDtoKindEnum;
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
        case r'ruleId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.ruleId = valueDes;
          break;
        case r'sourceRef':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sourceRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PayrollPayslipLineResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PayrollPayslipLineResponseDtoBuilder();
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

class PayrollPayslipLineResponseDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'EARNING')
  static const PayrollPayslipLineResponseDtoKindEnum EARNING =
      _$payrollPayslipLineResponseDtoKindEnum_EARNING;
  @BuiltValueEnumConst(wireName: r'DEDUCTION')
  static const PayrollPayslipLineResponseDtoKindEnum DEDUCTION =
      _$payrollPayslipLineResponseDtoKindEnum_DEDUCTION;
  @BuiltValueEnumConst(wireName: r'TAX')
  static const PayrollPayslipLineResponseDtoKindEnum TAX =
      _$payrollPayslipLineResponseDtoKindEnum_TAX;
  @BuiltValueEnumConst(wireName: r'EMPLOYER_CONTRIBUTION')
  static const PayrollPayslipLineResponseDtoKindEnum EMPLOYER_CONTRIBUTION =
      _$payrollPayslipLineResponseDtoKindEnum_EMPLOYER_CONTRIBUTION;
  @BuiltValueEnumConst(wireName: r'NET')
  static const PayrollPayslipLineResponseDtoKindEnum NET =
      _$payrollPayslipLineResponseDtoKindEnum_NET;

  static Serializer<PayrollPayslipLineResponseDtoKindEnum> get serializer =>
      _$payrollPayslipLineResponseDtoKindEnumSerializer;

  const PayrollPayslipLineResponseDtoKindEnum._(String name) : super(name);

  static BuiltSet<PayrollPayslipLineResponseDtoKindEnum> get values =>
      _$payrollPayslipLineResponseDtoKindEnumValues;
  static PayrollPayslipLineResponseDtoKindEnum valueOf(String name) =>
      _$payrollPayslipLineResponseDtoKindEnumValueOf(name);
}
