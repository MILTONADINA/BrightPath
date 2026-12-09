//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/payroll_payslip_line_response_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'payroll_payslip_response_dto.g.dart';

/// PayrollPayslipResponseDto
///
/// Properties:
/// * [payslipId]
/// * [kind]
/// * [employeeId]
/// * [runId]
/// * [runVersion]
/// * [currency]
/// * [calculationDigest]
/// * [lines]
/// * [contentDigest]
/// * [notice]
@BuiltValue()
abstract class PayrollPayslipResponseDto
    implements
        Built<PayrollPayslipResponseDto, PayrollPayslipResponseDtoBuilder> {
  @BuiltValueField(wireName: r'payslipId')
  String get payslipId;

  @BuiltValueField(wireName: r'kind')
  PayrollPayslipResponseDtoKindEnum get kind;
  // enum kindEnum {  PAYSLIP,  };

  @BuiltValueField(wireName: r'employeeId')
  String get employeeId;

  @BuiltValueField(wireName: r'runId')
  String get runId;

  @BuiltValueField(wireName: r'runVersion')
  num get runVersion;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'calculationDigest')
  String get calculationDigest;

  @BuiltValueField(wireName: r'lines')
  BuiltList<PayrollPayslipLineResponseDto> get lines;

  @BuiltValueField(wireName: r'contentDigest')
  String get contentDigest;

  @BuiltValueField(wireName: r'notice')
  String get notice;

  PayrollPayslipResponseDto._();

  factory PayrollPayslipResponseDto([
    void updates(PayrollPayslipResponseDtoBuilder b),
  ]) = _$PayrollPayslipResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PayrollPayslipResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PayrollPayslipResponseDto> get serializer =>
      _$PayrollPayslipResponseDtoSerializer();
}

class _$PayrollPayslipResponseDtoSerializer
    implements PrimitiveSerializer<PayrollPayslipResponseDto> {
  @override
  final Iterable<Type> types = const [
    PayrollPayslipResponseDto,
    _$PayrollPayslipResponseDto,
  ];

  @override
  final String wireName = r'PayrollPayslipResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PayrollPayslipResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'payslipId';
    yield serializers.serialize(
      object.payslipId,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(PayrollPayslipResponseDtoKindEnum),
    );
    yield r'employeeId';
    yield serializers.serialize(
      object.employeeId,
      specifiedType: const FullType(String),
    );
    yield r'runId';
    yield serializers.serialize(
      object.runId,
      specifiedType: const FullType(String),
    );
    yield r'runVersion';
    yield serializers.serialize(
      object.runVersion,
      specifiedType: const FullType(num),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'calculationDigest';
    yield serializers.serialize(
      object.calculationDigest,
      specifiedType: const FullType(String),
    );
    yield r'lines';
    yield serializers.serialize(
      object.lines,
      specifiedType: const FullType(BuiltList, [
        FullType(PayrollPayslipLineResponseDto),
      ]),
    );
    yield r'contentDigest';
    yield serializers.serialize(
      object.contentDigest,
      specifiedType: const FullType(String),
    );
    yield r'notice';
    yield serializers.serialize(
      object.notice,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PayrollPayslipResponseDto object, {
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
    required PayrollPayslipResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'payslipId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.payslipId = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PayrollPayslipResponseDtoKindEnum,
                    ),
                  )
                  as PayrollPayslipResponseDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'employeeId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.employeeId = valueDes;
          break;
        case r'runId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.runId = valueDes;
          break;
        case r'runVersion':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.runVersion = valueDes;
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
        case r'calculationDigest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.calculationDigest = valueDes;
          break;
        case r'lines':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(PayrollPayslipLineResponseDto),
                    ]),
                  )
                  as BuiltList<PayrollPayslipLineResponseDto>;
          result.lines.replace(valueDes);
          break;
        case r'contentDigest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.contentDigest = valueDes;
          break;
        case r'notice':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.notice = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PayrollPayslipResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PayrollPayslipResponseDtoBuilder();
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

class PayrollPayslipResponseDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PAYSLIP')
  static const PayrollPayslipResponseDtoKindEnum PAYSLIP =
      _$payrollPayslipResponseDtoKindEnum_PAYSLIP;

  static Serializer<PayrollPayslipResponseDtoKindEnum> get serializer =>
      _$payrollPayslipResponseDtoKindEnumSerializer;

  const PayrollPayslipResponseDtoKindEnum._(String name) : super(name);

  static BuiltSet<PayrollPayslipResponseDtoKindEnum> get values =>
      _$payrollPayslipResponseDtoKindEnumValues;
  static PayrollPayslipResponseDtoKindEnum valueOf(String name) =>
      _$payrollPayslipResponseDtoKindEnumValueOf(name);
}
