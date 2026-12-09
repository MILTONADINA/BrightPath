//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/payroll_payslip_issue_item_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'payroll_payslip_issue_response_dto.g.dart';

/// PayrollPayslipIssueResponseDto
///
/// Properties:
/// * [runId]
/// * [runVersion]
/// * [issued]
/// * [payslips]
/// * [notice] - States that a payslip is not proof of payment
@BuiltValue()
abstract class PayrollPayslipIssueResponseDto
    implements
        Built<
          PayrollPayslipIssueResponseDto,
          PayrollPayslipIssueResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'runId')
  String get runId;

  @BuiltValueField(wireName: r'runVersion')
  num get runVersion;

  @BuiltValueField(wireName: r'issued')
  num get issued;

  @BuiltValueField(wireName: r'payslips')
  BuiltList<PayrollPayslipIssueItemResponseDto> get payslips;

  /// States that a payslip is not proof of payment
  @BuiltValueField(wireName: r'notice')
  String get notice;

  PayrollPayslipIssueResponseDto._();

  factory PayrollPayslipIssueResponseDto([
    void updates(PayrollPayslipIssueResponseDtoBuilder b),
  ]) = _$PayrollPayslipIssueResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PayrollPayslipIssueResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PayrollPayslipIssueResponseDto> get serializer =>
      _$PayrollPayslipIssueResponseDtoSerializer();
}

class _$PayrollPayslipIssueResponseDtoSerializer
    implements PrimitiveSerializer<PayrollPayslipIssueResponseDto> {
  @override
  final Iterable<Type> types = const [
    PayrollPayslipIssueResponseDto,
    _$PayrollPayslipIssueResponseDto,
  ];

  @override
  final String wireName = r'PayrollPayslipIssueResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PayrollPayslipIssueResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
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
    yield r'issued';
    yield serializers.serialize(
      object.issued,
      specifiedType: const FullType(num),
    );
    yield r'payslips';
    yield serializers.serialize(
      object.payslips,
      specifiedType: const FullType(BuiltList, [
        FullType(PayrollPayslipIssueItemResponseDto),
      ]),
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
    PayrollPayslipIssueResponseDto object, {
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
    required PayrollPayslipIssueResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
        case r'issued':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.issued = valueDes;
          break;
        case r'payslips':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(PayrollPayslipIssueItemResponseDto),
                    ]),
                  )
                  as BuiltList<PayrollPayslipIssueItemResponseDto>;
          result.payslips.replace(valueDes);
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
  PayrollPayslipIssueResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PayrollPayslipIssueResponseDtoBuilder();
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
