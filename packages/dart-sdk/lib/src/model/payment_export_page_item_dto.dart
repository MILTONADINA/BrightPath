//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/finance_student_summary_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/payment_invoice_summary_dto.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'payment_export_page_item_dto.g.dart';

/// PaymentExportPageItemDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [receiptNumber]
/// * [studentId]
/// * [invoiceId]
/// * [guardianId]
/// * [amount]
/// * [paymentMethod]
/// * [paymentReference]
/// * [phoneNumber]
/// * [paymentDate]
/// * [processedBy]
/// * [status]
/// * [notes]
/// * [metadata]
/// * [createdAt]
/// * [updatedAt]
/// * [currency]
/// * [organizationId]
/// * [deletedAt]
/// * [students]
/// * [invoices]
@BuiltValue()
abstract class PaymentExportPageItemDto
    implements
        Built<PaymentExportPageItemDto, PaymentExportPageItemDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'receipt_number')
  String get receiptNumber;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'invoice_id')
  String? get invoiceId;

  @BuiltValueField(wireName: r'guardian_id')
  String? get guardianId;

  @BuiltValueField(wireName: r'amount')
  String get amount;

  @BuiltValueField(wireName: r'payment_method')
  PaymentExportPageItemDtoPaymentMethodEnum get paymentMethod;
  // enum paymentMethodEnum {  mpesa,  bank_transfer,  cash,  cheque,  card,  mobile_money,  airtel_money,  mtn_momo,  mtn_mobile_money,  orange_money,  tigopesa,  stripe,  online,  manual_installment,  airtel,  mtn,  };

  @BuiltValueField(wireName: r'payment_reference')
  String? get paymentReference;

  @BuiltValueField(wireName: r'phone_number')
  String? get phoneNumber;

  @BuiltValueField(wireName: r'payment_date')
  DateTime get paymentDate;

  @BuiltValueField(wireName: r'processed_by')
  String? get processedBy;

  @BuiltValueField(wireName: r'status')
  PaymentExportPageItemDtoStatusEnum get status;
  // enum statusEnum {  pending,  completed,  failed,  cancelled,  refunded,  verified,  disputed,  rejected,  flagged,  };

  @BuiltValueField(wireName: r'notes')
  String? get notes;

  @BuiltValueField(wireName: r'metadata')
  BuiltMap<String, JsonObject?>? get metadata;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime get updatedAt;

  @BuiltValueField(wireName: r'currency')
  String? get currency;

  @BuiltValueField(wireName: r'organization_id')
  String? get organizationId;

  @BuiltValueField(wireName: r'deleted_at')
  DateTime? get deletedAt;

  @BuiltValueField(wireName: r'students')
  FinanceStudentSummaryDto get students;

  @BuiltValueField(wireName: r'invoices')
  PaymentInvoiceSummaryDto? get invoices;

  PaymentExportPageItemDto._();

  factory PaymentExportPageItemDto([
    void updates(PaymentExportPageItemDtoBuilder b),
  ]) = _$PaymentExportPageItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PaymentExportPageItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PaymentExportPageItemDto> get serializer =>
      _$PaymentExportPageItemDtoSerializer();
}

class _$PaymentExportPageItemDtoSerializer
    implements PrimitiveSerializer<PaymentExportPageItemDto> {
  @override
  final Iterable<Type> types = const [
    PaymentExportPageItemDto,
    _$PaymentExportPageItemDto,
  ];

  @override
  final String wireName = r'PaymentExportPageItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PaymentExportPageItemDto object, {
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
    yield r'receipt_number';
    yield serializers.serialize(
      object.receiptNumber,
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
            specifiedType: const FullType.nullable(String),
          );
    yield r'guardian_id';
    yield object.guardianId == null
        ? null
        : serializers.serialize(
            object.guardianId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'amount';
    yield serializers.serialize(
      object.amount,
      specifiedType: const FullType(String),
    );
    yield r'payment_method';
    yield serializers.serialize(
      object.paymentMethod,
      specifiedType: const FullType(PaymentExportPageItemDtoPaymentMethodEnum),
    );
    yield r'payment_reference';
    yield object.paymentReference == null
        ? null
        : serializers.serialize(
            object.paymentReference,
            specifiedType: const FullType.nullable(String),
          );
    yield r'phone_number';
    yield object.phoneNumber == null
        ? null
        : serializers.serialize(
            object.phoneNumber,
            specifiedType: const FullType.nullable(String),
          );
    yield r'payment_date';
    yield serializers.serialize(
      object.paymentDate,
      specifiedType: const FullType(DateTime),
    );
    yield r'processed_by';
    yield object.processedBy == null
        ? null
        : serializers.serialize(
            object.processedBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(PaymentExportPageItemDtoStatusEnum),
    );
    yield r'notes';
    yield object.notes == null
        ? null
        : serializers.serialize(
            object.notes,
            specifiedType: const FullType.nullable(String),
          );
    yield r'metadata';
    yield object.metadata == null
        ? null
        : serializers.serialize(
            object.metadata,
            specifiedType: const FullType.nullable(BuiltMap, [
              FullType(String),
              FullType.nullable(JsonObject),
            ]),
          );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'updated_at';
    yield serializers.serialize(
      object.updatedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'currency';
    yield object.currency == null
        ? null
        : serializers.serialize(
            object.currency,
            specifiedType: const FullType.nullable(String),
          );
    yield r'organization_id';
    yield object.organizationId == null
        ? null
        : serializers.serialize(
            object.organizationId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'deleted_at';
    yield object.deletedAt == null
        ? null
        : serializers.serialize(
            object.deletedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'students';
    yield serializers.serialize(
      object.students,
      specifiedType: const FullType(FinanceStudentSummaryDto),
    );
    yield r'invoices';
    yield object.invoices == null
        ? null
        : serializers.serialize(
            object.invoices,
            specifiedType: const FullType.nullable(PaymentInvoiceSummaryDto),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    PaymentExportPageItemDto object, {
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
    required PaymentExportPageItemDtoBuilder result,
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
        case r'receipt_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.receiptNumber = valueDes;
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
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.invoiceId = valueDes;
          break;
        case r'guardian_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.guardianId = valueDes;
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
        case r'payment_method':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PaymentExportPageItemDtoPaymentMethodEnum,
                    ),
                  )
                  as PaymentExportPageItemDtoPaymentMethodEnum;
          result.paymentMethod = valueDes;
          break;
        case r'payment_reference':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.paymentReference = valueDes;
          break;
        case r'phone_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.phoneNumber = valueDes;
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
        case r'processed_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.processedBy = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PaymentExportPageItemDtoStatusEnum,
                    ),
                  )
                  as PaymentExportPageItemDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.notes = valueDes;
          break;
        case r'metadata':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>?;
          if (valueDes == null) continue;
          result.metadata.replace(valueDes);
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        case r'updated_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.updatedAt = valueDes;
          break;
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.currency = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.organizationId = valueDes;
          break;
        case r'deleted_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.deletedAt = valueDes;
          break;
        case r'students':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(FinanceStudentSummaryDto),
                  )
                  as FinanceStudentSummaryDto;
          result.students.replace(valueDes);
          break;
        case r'invoices':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      PaymentInvoiceSummaryDto,
                    ),
                  )
                  as PaymentInvoiceSummaryDto?;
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
  PaymentExportPageItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PaymentExportPageItemDtoBuilder();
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

class PaymentExportPageItemDtoPaymentMethodEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'mpesa')
  static const PaymentExportPageItemDtoPaymentMethodEnum mpesa =
      _$paymentExportPageItemDtoPaymentMethodEnum_mpesa;
  @BuiltValueEnumConst(wireName: r'bank_transfer')
  static const PaymentExportPageItemDtoPaymentMethodEnum bankTransfer =
      _$paymentExportPageItemDtoPaymentMethodEnum_bankTransfer;
  @BuiltValueEnumConst(wireName: r'cash')
  static const PaymentExportPageItemDtoPaymentMethodEnum cash =
      _$paymentExportPageItemDtoPaymentMethodEnum_cash;
  @BuiltValueEnumConst(wireName: r'cheque')
  static const PaymentExportPageItemDtoPaymentMethodEnum cheque =
      _$paymentExportPageItemDtoPaymentMethodEnum_cheque;
  @BuiltValueEnumConst(wireName: r'card')
  static const PaymentExportPageItemDtoPaymentMethodEnum card =
      _$paymentExportPageItemDtoPaymentMethodEnum_card;
  @BuiltValueEnumConst(wireName: r'mobile_money')
  static const PaymentExportPageItemDtoPaymentMethodEnum mobileMoney =
      _$paymentExportPageItemDtoPaymentMethodEnum_mobileMoney;
  @BuiltValueEnumConst(wireName: r'airtel_money')
  static const PaymentExportPageItemDtoPaymentMethodEnum airtelMoney =
      _$paymentExportPageItemDtoPaymentMethodEnum_airtelMoney;
  @BuiltValueEnumConst(wireName: r'mtn_momo')
  static const PaymentExportPageItemDtoPaymentMethodEnum mtnMomo =
      _$paymentExportPageItemDtoPaymentMethodEnum_mtnMomo;
  @BuiltValueEnumConst(wireName: r'mtn_mobile_money')
  static const PaymentExportPageItemDtoPaymentMethodEnum mtnMobileMoney =
      _$paymentExportPageItemDtoPaymentMethodEnum_mtnMobileMoney;
  @BuiltValueEnumConst(wireName: r'orange_money')
  static const PaymentExportPageItemDtoPaymentMethodEnum orangeMoney =
      _$paymentExportPageItemDtoPaymentMethodEnum_orangeMoney;
  @BuiltValueEnumConst(wireName: r'tigopesa')
  static const PaymentExportPageItemDtoPaymentMethodEnum tigopesa =
      _$paymentExportPageItemDtoPaymentMethodEnum_tigopesa;
  @BuiltValueEnumConst(wireName: r'stripe')
  static const PaymentExportPageItemDtoPaymentMethodEnum stripe =
      _$paymentExportPageItemDtoPaymentMethodEnum_stripe;
  @BuiltValueEnumConst(wireName: r'online')
  static const PaymentExportPageItemDtoPaymentMethodEnum online =
      _$paymentExportPageItemDtoPaymentMethodEnum_online;
  @BuiltValueEnumConst(wireName: r'manual_installment')
  static const PaymentExportPageItemDtoPaymentMethodEnum manualInstallment =
      _$paymentExportPageItemDtoPaymentMethodEnum_manualInstallment;
  @BuiltValueEnumConst(wireName: r'airtel')
  static const PaymentExportPageItemDtoPaymentMethodEnum airtel =
      _$paymentExportPageItemDtoPaymentMethodEnum_airtel;
  @BuiltValueEnumConst(wireName: r'mtn')
  static const PaymentExportPageItemDtoPaymentMethodEnum mtn =
      _$paymentExportPageItemDtoPaymentMethodEnum_mtn;

  static Serializer<PaymentExportPageItemDtoPaymentMethodEnum> get serializer =>
      _$paymentExportPageItemDtoPaymentMethodEnumSerializer;

  const PaymentExportPageItemDtoPaymentMethodEnum._(String name) : super(name);

  static BuiltSet<PaymentExportPageItemDtoPaymentMethodEnum> get values =>
      _$paymentExportPageItemDtoPaymentMethodEnumValues;
  static PaymentExportPageItemDtoPaymentMethodEnum valueOf(String name) =>
      _$paymentExportPageItemDtoPaymentMethodEnumValueOf(name);
}

class PaymentExportPageItemDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'pending')
  static const PaymentExportPageItemDtoStatusEnum pending =
      _$paymentExportPageItemDtoStatusEnum_pending;
  @BuiltValueEnumConst(wireName: r'completed')
  static const PaymentExportPageItemDtoStatusEnum completed =
      _$paymentExportPageItemDtoStatusEnum_completed;
  @BuiltValueEnumConst(wireName: r'failed')
  static const PaymentExportPageItemDtoStatusEnum failed =
      _$paymentExportPageItemDtoStatusEnum_failed;
  @BuiltValueEnumConst(wireName: r'cancelled')
  static const PaymentExportPageItemDtoStatusEnum cancelled =
      _$paymentExportPageItemDtoStatusEnum_cancelled;
  @BuiltValueEnumConst(wireName: r'refunded')
  static const PaymentExportPageItemDtoStatusEnum refunded =
      _$paymentExportPageItemDtoStatusEnum_refunded;
  @BuiltValueEnumConst(wireName: r'verified')
  static const PaymentExportPageItemDtoStatusEnum verified =
      _$paymentExportPageItemDtoStatusEnum_verified;
  @BuiltValueEnumConst(wireName: r'disputed')
  static const PaymentExportPageItemDtoStatusEnum disputed =
      _$paymentExportPageItemDtoStatusEnum_disputed;
  @BuiltValueEnumConst(wireName: r'rejected')
  static const PaymentExportPageItemDtoStatusEnum rejected =
      _$paymentExportPageItemDtoStatusEnum_rejected;
  @BuiltValueEnumConst(wireName: r'flagged')
  static const PaymentExportPageItemDtoStatusEnum flagged =
      _$paymentExportPageItemDtoStatusEnum_flagged;

  static Serializer<PaymentExportPageItemDtoStatusEnum> get serializer =>
      _$paymentExportPageItemDtoStatusEnumSerializer;

  const PaymentExportPageItemDtoStatusEnum._(String name) : super(name);

  static BuiltSet<PaymentExportPageItemDtoStatusEnum> get values =>
      _$paymentExportPageItemDtoStatusEnumValues;
  static PaymentExportPageItemDtoStatusEnum valueOf(String name) =>
      _$paymentExportPageItemDtoStatusEnumValueOf(name);
}
