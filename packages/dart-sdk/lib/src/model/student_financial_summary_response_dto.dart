//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/student_statement_invoice_response_dto.dart';
import 'package:brightpath_api/src/model/student_statement_payment_response_dto.dart';
import 'package:brightpath_api/src/model/student_financial_summary_totals_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'student_financial_summary_response_dto.g.dart';

/// StudentFinancialSummaryResponseDto
///
/// Properties:
/// * [invoices]
/// * [payments]
/// * [summary]
@BuiltValue()
abstract class StudentFinancialSummaryResponseDto
    implements
        Built<
          StudentFinancialSummaryResponseDto,
          StudentFinancialSummaryResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'invoices')
  BuiltList<StudentStatementInvoiceResponseDto> get invoices;

  @BuiltValueField(wireName: r'payments')
  BuiltList<StudentStatementPaymentResponseDto> get payments;

  @BuiltValueField(wireName: r'summary')
  StudentFinancialSummaryTotalsResponseDto get summary;

  StudentFinancialSummaryResponseDto._();

  factory StudentFinancialSummaryResponseDto([
    void updates(StudentFinancialSummaryResponseDtoBuilder b),
  ]) = _$StudentFinancialSummaryResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StudentFinancialSummaryResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StudentFinancialSummaryResponseDto> get serializer =>
      _$StudentFinancialSummaryResponseDtoSerializer();
}

class _$StudentFinancialSummaryResponseDtoSerializer
    implements PrimitiveSerializer<StudentFinancialSummaryResponseDto> {
  @override
  final Iterable<Type> types = const [
    StudentFinancialSummaryResponseDto,
    _$StudentFinancialSummaryResponseDto,
  ];

  @override
  final String wireName = r'StudentFinancialSummaryResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StudentFinancialSummaryResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'invoices';
    yield serializers.serialize(
      object.invoices,
      specifiedType: const FullType(BuiltList, [
        FullType(StudentStatementInvoiceResponseDto),
      ]),
    );
    yield r'payments';
    yield serializers.serialize(
      object.payments,
      specifiedType: const FullType(BuiltList, [
        FullType(StudentStatementPaymentResponseDto),
      ]),
    );
    yield r'summary';
    yield serializers.serialize(
      object.summary,
      specifiedType: const FullType(StudentFinancialSummaryTotalsResponseDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StudentFinancialSummaryResponseDto object, {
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
    required StudentFinancialSummaryResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'invoices':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(StudentStatementInvoiceResponseDto),
                    ]),
                  )
                  as BuiltList<StudentStatementInvoiceResponseDto>;
          result.invoices.replace(valueDes);
          break;
        case r'payments':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(StudentStatementPaymentResponseDto),
                    ]),
                  )
                  as BuiltList<StudentStatementPaymentResponseDto>;
          result.payments.replace(valueDes);
          break;
        case r'summary':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      StudentFinancialSummaryTotalsResponseDto,
                    ),
                  )
                  as StudentFinancialSummaryTotalsResponseDto;
          result.summary.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StudentFinancialSummaryResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StudentFinancialSummaryResponseDtoBuilder();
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
