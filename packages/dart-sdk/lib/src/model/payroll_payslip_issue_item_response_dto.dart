//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'payroll_payslip_issue_item_response_dto.g.dart';

/// PayrollPayslipIssueItemResponseDto
///
/// Properties:
/// * [payslipId]
/// * [employeeId]
/// * [contentDigest]
/// * [replay] - True when this payslip was already issued
@BuiltValue()
abstract class PayrollPayslipIssueItemResponseDto
    implements
        Built<
          PayrollPayslipIssueItemResponseDto,
          PayrollPayslipIssueItemResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'payslipId')
  String get payslipId;

  @BuiltValueField(wireName: r'employeeId')
  String get employeeId;

  @BuiltValueField(wireName: r'contentDigest')
  String get contentDigest;

  /// True when this payslip was already issued
  @BuiltValueField(wireName: r'replay')
  bool get replay;

  PayrollPayslipIssueItemResponseDto._();

  factory PayrollPayslipIssueItemResponseDto([
    void updates(PayrollPayslipIssueItemResponseDtoBuilder b),
  ]) = _$PayrollPayslipIssueItemResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PayrollPayslipIssueItemResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PayrollPayslipIssueItemResponseDto> get serializer =>
      _$PayrollPayslipIssueItemResponseDtoSerializer();
}

class _$PayrollPayslipIssueItemResponseDtoSerializer
    implements PrimitiveSerializer<PayrollPayslipIssueItemResponseDto> {
  @override
  final Iterable<Type> types = const [
    PayrollPayslipIssueItemResponseDto,
    _$PayrollPayslipIssueItemResponseDto,
  ];

  @override
  final String wireName = r'PayrollPayslipIssueItemResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PayrollPayslipIssueItemResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'payslipId';
    yield serializers.serialize(
      object.payslipId,
      specifiedType: const FullType(String),
    );
    yield r'employeeId';
    yield serializers.serialize(
      object.employeeId,
      specifiedType: const FullType(String),
    );
    yield r'contentDigest';
    yield serializers.serialize(
      object.contentDigest,
      specifiedType: const FullType(String),
    );
    yield r'replay';
    yield serializers.serialize(
      object.replay,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PayrollPayslipIssueItemResponseDto object, {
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
    required PayrollPayslipIssueItemResponseDtoBuilder result,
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
        case r'employeeId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.employeeId = valueDes;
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
        case r'replay':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.replay = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PayrollPayslipIssueItemResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PayrollPayslipIssueItemResponseDtoBuilder();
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
