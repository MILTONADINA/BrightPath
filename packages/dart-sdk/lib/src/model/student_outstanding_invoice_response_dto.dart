//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'student_outstanding_invoice_response_dto.g.dart';

/// StudentOutstandingInvoiceResponseDto
///
/// Properties:
/// * [id]
/// * [invoiceNumber]
/// * [totalAmount] - Invoice total, decimal string
/// * [balance] - Outstanding balance stored on issue, decimal string; null on an untouched legacy row
/// * [amountPaid] - Amount already paid, decimal string
/// * [currency]
/// * [dueDate] - A @db.Date column; serialized as the ISO instant of that date at 00:00 UTC
/// * [status]
@BuiltValue()
abstract class StudentOutstandingInvoiceResponseDto
    implements
        Built<StudentOutstandingInvoiceResponseDto,
            StudentOutstandingInvoiceResponseDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'invoice_number')
  String get invoiceNumber;

  /// Invoice total, decimal string
  @BuiltValueField(wireName: r'total_amount')
  String get totalAmount;

  /// Outstanding balance stored on issue, decimal string; null on an untouched legacy row
  @BuiltValueField(wireName: r'balance')
  String? get balance;

  /// Amount already paid, decimal string
  @BuiltValueField(wireName: r'amount_paid')
  String? get amountPaid;

  @BuiltValueField(wireName: r'currency')
  String? get currency;

  /// A @db.Date column; serialized as the ISO instant of that date at 00:00 UTC
  @BuiltValueField(wireName: r'due_date')
  DateTime get dueDate;

  @BuiltValueField(wireName: r'status')
  String get status;

  StudentOutstandingInvoiceResponseDto._();

  factory StudentOutstandingInvoiceResponseDto(
          [void updates(StudentOutstandingInvoiceResponseDtoBuilder b)]) =
      _$StudentOutstandingInvoiceResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StudentOutstandingInvoiceResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StudentOutstandingInvoiceResponseDto> get serializer =>
      _$StudentOutstandingInvoiceResponseDtoSerializer();
}

class _$StudentOutstandingInvoiceResponseDtoSerializer
    implements PrimitiveSerializer<StudentOutstandingInvoiceResponseDto> {
  @override
  final Iterable<Type> types = const [
    StudentOutstandingInvoiceResponseDto,
    _$StudentOutstandingInvoiceResponseDto
  ];

  @override
  final String wireName = r'StudentOutstandingInvoiceResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StudentOutstandingInvoiceResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'invoice_number';
    yield serializers.serialize(
      object.invoiceNumber,
      specifiedType: const FullType(String),
    );
    yield r'total_amount';
    yield serializers.serialize(
      object.totalAmount,
      specifiedType: const FullType(String),
    );
    yield r'balance';
    yield object.balance == null
        ? null
        : serializers.serialize(
            object.balance,
            specifiedType: const FullType.nullable(String),
          );
    yield r'amount_paid';
    yield object.amountPaid == null
        ? null
        : serializers.serialize(
            object.amountPaid,
            specifiedType: const FullType.nullable(String),
          );
    yield r'currency';
    yield object.currency == null
        ? null
        : serializers.serialize(
            object.currency,
            specifiedType: const FullType.nullable(String),
          );
    yield r'due_date';
    yield serializers.serialize(
      object.dueDate,
      specifiedType: const FullType(DateTime),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StudentOutstandingInvoiceResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required StudentOutstandingInvoiceResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'invoice_number':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.invoiceNumber = valueDes;
          break;
        case r'total_amount':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.totalAmount = valueDes;
          break;
        case r'balance':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.balance = valueDes;
          break;
        case r'amount_paid':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.amountPaid = valueDes;
          break;
        case r'currency':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.currency = valueDes;
          break;
        case r'due_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.dueDate = valueDes;
          break;
        case r'status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.status = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StudentOutstandingInvoiceResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StudentOutstandingInvoiceResponseDtoBuilder();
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
