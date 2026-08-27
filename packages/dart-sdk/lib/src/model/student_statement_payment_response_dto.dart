//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/statement_invoice_summary_response_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'student_statement_payment_response_dto.g.dart';

/// StudentStatementPaymentResponseDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [studentId]
/// * [invoiceId]
/// * [amount]
/// * [currency]
/// * [paymentMethod]
/// * [paymentReference]
/// * [paymentDate]
/// * [status]
/// * [invoices]
@BuiltValue()
abstract class StudentStatementPaymentResponseDto
    implements
        Built<
          StudentStatementPaymentResponseDto,
          StudentStatementPaymentResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'invoice_id')
  JsonObject? get invoiceId;

  @BuiltValueField(wireName: r'amount')
  String get amount;

  @BuiltValueField(wireName: r'currency')
  JsonObject? get currency;

  @BuiltValueField(wireName: r'payment_method')
  StudentStatementPaymentResponseDtoPaymentMethodEnum get paymentMethod;
  // enum paymentMethodEnum {  mpesa,  bank_transfer,  cash,  cheque,  card,  mobile_money,  airtel_money,  mtn_momo,  mtn_mobile_money,  orange_money,  tigopesa,  stripe,  online,  manual_installment,  airtel,  mtn,  };

  @BuiltValueField(wireName: r'payment_reference')
  JsonObject? get paymentReference;

  @BuiltValueField(wireName: r'payment_date')
  DateTime get paymentDate;

  @BuiltValueField(wireName: r'status')
  StudentStatementPaymentResponseDtoStatusEnum get status;
  // enum statusEnum {  pending,  completed,  failed,  cancelled,  refunded,  verified,  disputed,  rejected,  flagged,  };

  @BuiltValueField(wireName: r'invoices')
  StatementInvoiceSummaryResponseDto? get invoices;

  StudentStatementPaymentResponseDto._();

  factory StudentStatementPaymentResponseDto([
    void updates(StudentStatementPaymentResponseDtoBuilder b),
  ]) = _$StudentStatementPaymentResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StudentStatementPaymentResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StudentStatementPaymentResponseDto> get serializer =>
      _$StudentStatementPaymentResponseDtoSerializer();
}

class _$StudentStatementPaymentResponseDtoSerializer
    implements PrimitiveSerializer<StudentStatementPaymentResponseDto> {
  @override
  final Iterable<Type> types = const [
    StudentStatementPaymentResponseDto,
    _$StudentStatementPaymentResponseDto,
  ];

  @override
  final String wireName = r'StudentStatementPaymentResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StudentStatementPaymentResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'invoice_id';
    yield object.invoiceId == null
        ? null
        : serializers.serialize(
            object.invoiceId,
            specifiedType: const FullType.nullable(JsonObject),
          );
    yield r'amount';
    yield serializers.serialize(
      object.amount,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield object.currency == null
        ? null
        : serializers.serialize(
            object.currency,
            specifiedType: const FullType.nullable(JsonObject),
          );
    yield r'payment_method';
    yield serializers.serialize(
      object.paymentMethod,
      specifiedType: const FullType(
        StudentStatementPaymentResponseDtoPaymentMethodEnum,
      ),
    );
    yield r'payment_reference';
    yield object.paymentReference == null
        ? null
        : serializers.serialize(
            object.paymentReference,
            specifiedType: const FullType.nullable(JsonObject),
          );
    yield r'payment_date';
    yield serializers.serialize(
      object.paymentDate,
      specifiedType: const FullType(DateTime),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(
        StudentStatementPaymentResponseDtoStatusEnum,
      ),
    );
    yield r'invoices';
    yield object.invoices == null
        ? null
        : serializers.serialize(
            object.invoices,
            specifiedType: const FullType.nullable(
              StatementInvoiceSummaryResponseDto,
            ),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    StudentStatementPaymentResponseDto object, {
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
    required StudentStatementPaymentResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'invoice_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(JsonObject),
                  )
                  as JsonObject?;
          if (valueDes == null) continue;
          result.invoiceId = valueDes;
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
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(JsonObject),
                  )
                  as JsonObject?;
          if (valueDes == null) continue;
          result.currency = valueDes;
          break;
        case r'payment_method':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      StudentStatementPaymentResponseDtoPaymentMethodEnum,
                    ),
                  )
                  as StudentStatementPaymentResponseDtoPaymentMethodEnum;
          result.paymentMethod = valueDes;
          break;
        case r'payment_reference':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(JsonObject),
                  )
                  as JsonObject?;
          if (valueDes == null) continue;
          result.paymentReference = valueDes;
          break;
        case r'payment_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.paymentDate = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      StudentStatementPaymentResponseDtoStatusEnum,
                    ),
                  )
                  as StudentStatementPaymentResponseDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'invoices':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      StatementInvoiceSummaryResponseDto,
                    ),
                  )
                  as StatementInvoiceSummaryResponseDto?;
          if (valueDes == null) continue;
          result.invoices.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StudentStatementPaymentResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StudentStatementPaymentResponseDtoBuilder();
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

class StudentStatementPaymentResponseDtoPaymentMethodEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'mpesa')
  static const StudentStatementPaymentResponseDtoPaymentMethodEnum mpesa =
      _$studentStatementPaymentResponseDtoPaymentMethodEnum_mpesa;
  @BuiltValueEnumConst(wireName: r'bank_transfer')
  static const StudentStatementPaymentResponseDtoPaymentMethodEnum
  bankTransfer =
      _$studentStatementPaymentResponseDtoPaymentMethodEnum_bankTransfer;
  @BuiltValueEnumConst(wireName: r'cash')
  static const StudentStatementPaymentResponseDtoPaymentMethodEnum cash =
      _$studentStatementPaymentResponseDtoPaymentMethodEnum_cash;
  @BuiltValueEnumConst(wireName: r'cheque')
  static const StudentStatementPaymentResponseDtoPaymentMethodEnum cheque =
      _$studentStatementPaymentResponseDtoPaymentMethodEnum_cheque;
  @BuiltValueEnumConst(wireName: r'card')
  static const StudentStatementPaymentResponseDtoPaymentMethodEnum card =
      _$studentStatementPaymentResponseDtoPaymentMethodEnum_card;
  @BuiltValueEnumConst(wireName: r'mobile_money')
  static const StudentStatementPaymentResponseDtoPaymentMethodEnum mobileMoney =
      _$studentStatementPaymentResponseDtoPaymentMethodEnum_mobileMoney;
  @BuiltValueEnumConst(wireName: r'airtel_money')
  static const StudentStatementPaymentResponseDtoPaymentMethodEnum airtelMoney =
      _$studentStatementPaymentResponseDtoPaymentMethodEnum_airtelMoney;
  @BuiltValueEnumConst(wireName: r'mtn_momo')
  static const StudentStatementPaymentResponseDtoPaymentMethodEnum mtnMomo =
      _$studentStatementPaymentResponseDtoPaymentMethodEnum_mtnMomo;
  @BuiltValueEnumConst(wireName: r'mtn_mobile_money')
  static const StudentStatementPaymentResponseDtoPaymentMethodEnum
  mtnMobileMoney =
      _$studentStatementPaymentResponseDtoPaymentMethodEnum_mtnMobileMoney;
  @BuiltValueEnumConst(wireName: r'orange_money')
  static const StudentStatementPaymentResponseDtoPaymentMethodEnum orangeMoney =
      _$studentStatementPaymentResponseDtoPaymentMethodEnum_orangeMoney;
  @BuiltValueEnumConst(wireName: r'tigopesa')
  static const StudentStatementPaymentResponseDtoPaymentMethodEnum tigopesa =
      _$studentStatementPaymentResponseDtoPaymentMethodEnum_tigopesa;
  @BuiltValueEnumConst(wireName: r'stripe')
  static const StudentStatementPaymentResponseDtoPaymentMethodEnum stripe =
      _$studentStatementPaymentResponseDtoPaymentMethodEnum_stripe;
  @BuiltValueEnumConst(wireName: r'online')
  static const StudentStatementPaymentResponseDtoPaymentMethodEnum online =
      _$studentStatementPaymentResponseDtoPaymentMethodEnum_online;
  @BuiltValueEnumConst(wireName: r'manual_installment')
  static const StudentStatementPaymentResponseDtoPaymentMethodEnum
  manualInstallment =
      _$studentStatementPaymentResponseDtoPaymentMethodEnum_manualInstallment;
  @BuiltValueEnumConst(wireName: r'airtel')
  static const StudentStatementPaymentResponseDtoPaymentMethodEnum airtel =
      _$studentStatementPaymentResponseDtoPaymentMethodEnum_airtel;
  @BuiltValueEnumConst(wireName: r'mtn')
  static const StudentStatementPaymentResponseDtoPaymentMethodEnum mtn =
      _$studentStatementPaymentResponseDtoPaymentMethodEnum_mtn;

  static Serializer<StudentStatementPaymentResponseDtoPaymentMethodEnum>
  get serializer =>
      _$studentStatementPaymentResponseDtoPaymentMethodEnumSerializer;

  const StudentStatementPaymentResponseDtoPaymentMethodEnum._(String name)
    : super(name);

  static BuiltSet<StudentStatementPaymentResponseDtoPaymentMethodEnum>
  get values => _$studentStatementPaymentResponseDtoPaymentMethodEnumValues;
  static StudentStatementPaymentResponseDtoPaymentMethodEnum valueOf(
    String name,
  ) => _$studentStatementPaymentResponseDtoPaymentMethodEnumValueOf(name);
}

class StudentStatementPaymentResponseDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'pending')
  static const StudentStatementPaymentResponseDtoStatusEnum pending =
      _$studentStatementPaymentResponseDtoStatusEnum_pending;
  @BuiltValueEnumConst(wireName: r'completed')
  static const StudentStatementPaymentResponseDtoStatusEnum completed =
      _$studentStatementPaymentResponseDtoStatusEnum_completed;
  @BuiltValueEnumConst(wireName: r'failed')
  static const StudentStatementPaymentResponseDtoStatusEnum failed =
      _$studentStatementPaymentResponseDtoStatusEnum_failed;
  @BuiltValueEnumConst(wireName: r'cancelled')
  static const StudentStatementPaymentResponseDtoStatusEnum cancelled =
      _$studentStatementPaymentResponseDtoStatusEnum_cancelled;
  @BuiltValueEnumConst(wireName: r'refunded')
  static const StudentStatementPaymentResponseDtoStatusEnum refunded =
      _$studentStatementPaymentResponseDtoStatusEnum_refunded;
  @BuiltValueEnumConst(wireName: r'verified')
  static const StudentStatementPaymentResponseDtoStatusEnum verified =
      _$studentStatementPaymentResponseDtoStatusEnum_verified;
  @BuiltValueEnumConst(wireName: r'disputed')
  static const StudentStatementPaymentResponseDtoStatusEnum disputed =
      _$studentStatementPaymentResponseDtoStatusEnum_disputed;
  @BuiltValueEnumConst(wireName: r'rejected')
  static const StudentStatementPaymentResponseDtoStatusEnum rejected =
      _$studentStatementPaymentResponseDtoStatusEnum_rejected;
  @BuiltValueEnumConst(wireName: r'flagged')
  static const StudentStatementPaymentResponseDtoStatusEnum flagged =
      _$studentStatementPaymentResponseDtoStatusEnum_flagged;

  static Serializer<StudentStatementPaymentResponseDtoStatusEnum>
  get serializer => _$studentStatementPaymentResponseDtoStatusEnumSerializer;

  const StudentStatementPaymentResponseDtoStatusEnum._(String name)
    : super(name);

  static BuiltSet<StudentStatementPaymentResponseDtoStatusEnum> get values =>
      _$studentStatementPaymentResponseDtoStatusEnumValues;
  static StudentStatementPaymentResponseDtoStatusEnum valueOf(String name) =>
      _$studentStatementPaymentResponseDtoStatusEnumValueOf(name);
}
