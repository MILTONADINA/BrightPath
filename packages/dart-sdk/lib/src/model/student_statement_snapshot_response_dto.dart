//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/student_statement_invoice_response_dto.dart';
import 'package:brightpath_api/src/model/student_statement_summary_response_dto.dart';
import 'package:brightpath_api/src/model/student_statement_payment_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'student_statement_snapshot_response_dto.g.dart';

/// StudentStatementSnapshotResponseDto
///
/// Properties:
/// * [invoices]
/// * [payments]
/// * [summary]
@BuiltValue()
abstract class StudentStatementSnapshotResponseDto
    implements
        Built<
          StudentStatementSnapshotResponseDto,
          StudentStatementSnapshotResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'invoices')
  BuiltList<StudentStatementInvoiceResponseDto> get invoices;

  @BuiltValueField(wireName: r'payments')
  BuiltList<StudentStatementPaymentResponseDto> get payments;

  @BuiltValueField(wireName: r'summary')
  StudentStatementSummaryResponseDto get summary;

  StudentStatementSnapshotResponseDto._();

  factory StudentStatementSnapshotResponseDto([
    void updates(StudentStatementSnapshotResponseDtoBuilder b),
  ]) = _$StudentStatementSnapshotResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StudentStatementSnapshotResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StudentStatementSnapshotResponseDto> get serializer =>
      _$StudentStatementSnapshotResponseDtoSerializer();
}

class _$StudentStatementSnapshotResponseDtoSerializer
    implements PrimitiveSerializer<StudentStatementSnapshotResponseDto> {
  @override
  final Iterable<Type> types = const [
    StudentStatementSnapshotResponseDto,
    _$StudentStatementSnapshotResponseDto,
  ];

  @override
  final String wireName = r'StudentStatementSnapshotResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StudentStatementSnapshotResponseDto object, {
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
      specifiedType: const FullType(StudentStatementSummaryResponseDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StudentStatementSnapshotResponseDto object, {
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
    required StudentStatementSnapshotResponseDtoBuilder result,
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
                      StudentStatementSummaryResponseDto,
                    ),
                  )
                  as StudentStatementSummaryResponseDto;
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
  StudentStatementSnapshotResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StudentStatementSnapshotResponseDtoBuilder();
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
