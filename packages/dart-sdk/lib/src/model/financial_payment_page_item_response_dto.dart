//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/financial_student_identity_response_dto.dart';
import 'package:brightpath_api/src/model/financial_invoice_scalar_response_dto.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'financial_payment_page_item_response_dto.g.dart';

/// FinancialPaymentPageItemResponseDto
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
abstract class FinancialPaymentPageItemResponseDto
    implements
        Built<
          FinancialPaymentPageItemResponseDto,
          FinancialPaymentPageItemResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'receipt_number')
  String get receiptNumber;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'invoice_id')
  JsonObject? get invoiceId;

  @BuiltValueField(wireName: r'guardian_id')
  JsonObject? get guardianId;

  @BuiltValueField(wireName: r'amount')
  String get amount;

  @BuiltValueField(wireName: r'payment_method')
  FinancialPaymentPageItemResponseDtoPaymentMethodEnum get paymentMethod;
  // enum paymentMethodEnum {  mpesa,  bank_transfer,  cash,  cheque,  card,  mobile_money,  airtel_money,  mtn_momo,  mtn_mobile_money,  orange_money,  tigopesa,  stripe,  online,  manual_installment,  airtel,  mtn,  };

  @BuiltValueField(wireName: r'payment_reference')
  JsonObject? get paymentReference;

  @BuiltValueField(wireName: r'phone_number')
  JsonObject? get phoneNumber;

  @BuiltValueField(wireName: r'payment_date')
  DateTime get paymentDate;

  @BuiltValueField(wireName: r'processed_by')
  JsonObject? get processedBy;

  @BuiltValueField(wireName: r'status')
  FinancialPaymentPageItemResponseDtoStatusEnum get status;
  // enum statusEnum {  pending,  completed,  failed,  cancelled,  refunded,  verified,  disputed,  rejected,  flagged,  };

  @BuiltValueField(wireName: r'notes')
  JsonObject? get notes;

  @BuiltValueField(wireName: r'metadata')
  BuiltMap<String, JsonObject?>? get metadata;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime get updatedAt;

  @BuiltValueField(wireName: r'currency')
  JsonObject? get currency;

  @BuiltValueField(wireName: r'organization_id')
  JsonObject? get organizationId;

  @BuiltValueField(wireName: r'deleted_at')
  DateTime? get deletedAt;

  @BuiltValueField(wireName: r'students')
  FinancialStudentIdentityResponseDto get students;

  @BuiltValueField(wireName: r'invoices')
  FinancialInvoiceScalarResponseDto? get invoices;

  FinancialPaymentPageItemResponseDto._();

  factory FinancialPaymentPageItemResponseDto([
    void updates(FinancialPaymentPageItemResponseDtoBuilder b),
  ]) = _$FinancialPaymentPageItemResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinancialPaymentPageItemResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinancialPaymentPageItemResponseDto> get serializer =>
      _$FinancialPaymentPageItemResponseDtoSerializer();
}

class _$FinancialPaymentPageItemResponseDtoSerializer
    implements PrimitiveSerializer<FinancialPaymentPageItemResponseDto> {
  @override
  final Iterable<Type> types = const [
    FinancialPaymentPageItemResponseDto,
    _$FinancialPaymentPageItemResponseDto,
  ];

  @override
  final String wireName = r'FinancialPaymentPageItemResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinancialPaymentPageItemResponseDto object, {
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
            specifiedType: const FullType.nullable(JsonObject),
          );
    yield r'guardian_id';
    yield object.guardianId == null
        ? null
        : serializers.serialize(
            object.guardianId,
            specifiedType: const FullType.nullable(JsonObject),
          );
    yield r'amount';
    yield serializers.serialize(
      object.amount,
      specifiedType: const FullType(String),
    );
    yield r'payment_method';
    yield serializers.serialize(
      object.paymentMethod,
      specifiedType: const FullType(
        FinancialPaymentPageItemResponseDtoPaymentMethodEnum,
      ),
    );
    yield r'payment_reference';
    yield object.paymentReference == null
        ? null
        : serializers.serialize(
            object.paymentReference,
            specifiedType: const FullType.nullable(JsonObject),
          );
    yield r'phone_number';
    yield object.phoneNumber == null
        ? null
        : serializers.serialize(
            object.phoneNumber,
            specifiedType: const FullType.nullable(JsonObject),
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
            specifiedType: const FullType.nullable(JsonObject),
          );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(
        FinancialPaymentPageItemResponseDtoStatusEnum,
      ),
    );
    yield r'notes';
    yield object.notes == null
        ? null
        : serializers.serialize(
            object.notes,
            specifiedType: const FullType.nullable(JsonObject),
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
            specifiedType: const FullType.nullable(JsonObject),
          );
    yield r'organization_id';
    yield object.organizationId == null
        ? null
        : serializers.serialize(
            object.organizationId,
            specifiedType: const FullType.nullable(JsonObject),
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
      specifiedType: const FullType(FinancialStudentIdentityResponseDto),
    );
    yield r'invoices';
    yield object.invoices == null
        ? null
        : serializers.serialize(
            object.invoices,
            specifiedType: const FullType.nullable(
              FinancialInvoiceScalarResponseDto,
            ),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinancialPaymentPageItemResponseDto object, {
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
    required FinancialPaymentPageItemResponseDtoBuilder result,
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
                    specifiedType: const FullType.nullable(JsonObject),
                  )
                  as JsonObject?;
          if (valueDes == null) continue;
          result.invoiceId = valueDes;
          break;
        case r'guardian_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(JsonObject),
                  )
                  as JsonObject?;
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
                      FinancialPaymentPageItemResponseDtoPaymentMethodEnum,
                    ),
                  )
                  as FinancialPaymentPageItemResponseDtoPaymentMethodEnum;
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
        case r'phone_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(JsonObject),
                  )
                  as JsonObject?;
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
                    specifiedType: const FullType.nullable(JsonObject),
                  )
                  as JsonObject?;
          if (valueDes == null) continue;
          result.processedBy = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FinancialPaymentPageItemResponseDtoStatusEnum,
                    ),
                  )
                  as FinancialPaymentPageItemResponseDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(JsonObject),
                  )
                  as JsonObject?;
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
                    specifiedType: const FullType.nullable(JsonObject),
                  )
                  as JsonObject?;
          if (valueDes == null) continue;
          result.currency = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(JsonObject),
                  )
                  as JsonObject?;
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
                    specifiedType: const FullType(
                      FinancialStudentIdentityResponseDto,
                    ),
                  )
                  as FinancialStudentIdentityResponseDto;
          result.students.replace(valueDes);
          break;
        case r'invoices':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      FinancialInvoiceScalarResponseDto,
                    ),
                  )
                  as FinancialInvoiceScalarResponseDto?;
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
  FinancialPaymentPageItemResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinancialPaymentPageItemResponseDtoBuilder();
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

class FinancialPaymentPageItemResponseDtoPaymentMethodEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'mpesa')
  static const FinancialPaymentPageItemResponseDtoPaymentMethodEnum mpesa =
      _$financialPaymentPageItemResponseDtoPaymentMethodEnum_mpesa;
  @BuiltValueEnumConst(wireName: r'bank_transfer')
  static const FinancialPaymentPageItemResponseDtoPaymentMethodEnum
  bankTransfer =
      _$financialPaymentPageItemResponseDtoPaymentMethodEnum_bankTransfer;
  @BuiltValueEnumConst(wireName: r'cash')
  static const FinancialPaymentPageItemResponseDtoPaymentMethodEnum cash =
      _$financialPaymentPageItemResponseDtoPaymentMethodEnum_cash;
  @BuiltValueEnumConst(wireName: r'cheque')
  static const FinancialPaymentPageItemResponseDtoPaymentMethodEnum cheque =
      _$financialPaymentPageItemResponseDtoPaymentMethodEnum_cheque;
  @BuiltValueEnumConst(wireName: r'card')
  static const FinancialPaymentPageItemResponseDtoPaymentMethodEnum card =
      _$financialPaymentPageItemResponseDtoPaymentMethodEnum_card;
  @BuiltValueEnumConst(wireName: r'mobile_money')
  static const FinancialPaymentPageItemResponseDtoPaymentMethodEnum
  mobileMoney =
      _$financialPaymentPageItemResponseDtoPaymentMethodEnum_mobileMoney;
  @BuiltValueEnumConst(wireName: r'airtel_money')
  static const FinancialPaymentPageItemResponseDtoPaymentMethodEnum
  airtelMoney =
      _$financialPaymentPageItemResponseDtoPaymentMethodEnum_airtelMoney;
  @BuiltValueEnumConst(wireName: r'mtn_momo')
  static const FinancialPaymentPageItemResponseDtoPaymentMethodEnum mtnMomo =
      _$financialPaymentPageItemResponseDtoPaymentMethodEnum_mtnMomo;
  @BuiltValueEnumConst(wireName: r'mtn_mobile_money')
  static const FinancialPaymentPageItemResponseDtoPaymentMethodEnum
  mtnMobileMoney =
      _$financialPaymentPageItemResponseDtoPaymentMethodEnum_mtnMobileMoney;
  @BuiltValueEnumConst(wireName: r'orange_money')
  static const FinancialPaymentPageItemResponseDtoPaymentMethodEnum
  orangeMoney =
      _$financialPaymentPageItemResponseDtoPaymentMethodEnum_orangeMoney;
  @BuiltValueEnumConst(wireName: r'tigopesa')
  static const FinancialPaymentPageItemResponseDtoPaymentMethodEnum tigopesa =
      _$financialPaymentPageItemResponseDtoPaymentMethodEnum_tigopesa;
  @BuiltValueEnumConst(wireName: r'stripe')
  static const FinancialPaymentPageItemResponseDtoPaymentMethodEnum stripe =
      _$financialPaymentPageItemResponseDtoPaymentMethodEnum_stripe;
  @BuiltValueEnumConst(wireName: r'online')
  static const FinancialPaymentPageItemResponseDtoPaymentMethodEnum online =
      _$financialPaymentPageItemResponseDtoPaymentMethodEnum_online;
  @BuiltValueEnumConst(wireName: r'manual_installment')
  static const FinancialPaymentPageItemResponseDtoPaymentMethodEnum
  manualInstallment =
      _$financialPaymentPageItemResponseDtoPaymentMethodEnum_manualInstallment;
  @BuiltValueEnumConst(wireName: r'airtel')
  static const FinancialPaymentPageItemResponseDtoPaymentMethodEnum airtel =
      _$financialPaymentPageItemResponseDtoPaymentMethodEnum_airtel;
  @BuiltValueEnumConst(wireName: r'mtn')
  static const FinancialPaymentPageItemResponseDtoPaymentMethodEnum mtn =
      _$financialPaymentPageItemResponseDtoPaymentMethodEnum_mtn;

  static Serializer<FinancialPaymentPageItemResponseDtoPaymentMethodEnum>
  get serializer =>
      _$financialPaymentPageItemResponseDtoPaymentMethodEnumSerializer;

  const FinancialPaymentPageItemResponseDtoPaymentMethodEnum._(String name)
    : super(name);

  static BuiltSet<FinancialPaymentPageItemResponseDtoPaymentMethodEnum>
  get values => _$financialPaymentPageItemResponseDtoPaymentMethodEnumValues;
  static FinancialPaymentPageItemResponseDtoPaymentMethodEnum valueOf(
    String name,
  ) => _$financialPaymentPageItemResponseDtoPaymentMethodEnumValueOf(name);
}

class FinancialPaymentPageItemResponseDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'pending')
  static const FinancialPaymentPageItemResponseDtoStatusEnum pending =
      _$financialPaymentPageItemResponseDtoStatusEnum_pending;
  @BuiltValueEnumConst(wireName: r'completed')
  static const FinancialPaymentPageItemResponseDtoStatusEnum completed =
      _$financialPaymentPageItemResponseDtoStatusEnum_completed;
  @BuiltValueEnumConst(wireName: r'failed')
  static const FinancialPaymentPageItemResponseDtoStatusEnum failed =
      _$financialPaymentPageItemResponseDtoStatusEnum_failed;
  @BuiltValueEnumConst(wireName: r'cancelled')
  static const FinancialPaymentPageItemResponseDtoStatusEnum cancelled =
      _$financialPaymentPageItemResponseDtoStatusEnum_cancelled;
  @BuiltValueEnumConst(wireName: r'refunded')
  static const FinancialPaymentPageItemResponseDtoStatusEnum refunded =
      _$financialPaymentPageItemResponseDtoStatusEnum_refunded;
  @BuiltValueEnumConst(wireName: r'verified')
  static const FinancialPaymentPageItemResponseDtoStatusEnum verified =
      _$financialPaymentPageItemResponseDtoStatusEnum_verified;
  @BuiltValueEnumConst(wireName: r'disputed')
  static const FinancialPaymentPageItemResponseDtoStatusEnum disputed =
      _$financialPaymentPageItemResponseDtoStatusEnum_disputed;
  @BuiltValueEnumConst(wireName: r'rejected')
  static const FinancialPaymentPageItemResponseDtoStatusEnum rejected =
      _$financialPaymentPageItemResponseDtoStatusEnum_rejected;
  @BuiltValueEnumConst(wireName: r'flagged')
  static const FinancialPaymentPageItemResponseDtoStatusEnum flagged =
      _$financialPaymentPageItemResponseDtoStatusEnum_flagged;

  static Serializer<FinancialPaymentPageItemResponseDtoStatusEnum>
  get serializer => _$financialPaymentPageItemResponseDtoStatusEnumSerializer;

  const FinancialPaymentPageItemResponseDtoStatusEnum._(String name)
    : super(name);

  static BuiltSet<FinancialPaymentPageItemResponseDtoStatusEnum> get values =>
      _$financialPaymentPageItemResponseDtoStatusEnumValues;
  static FinancialPaymentPageItemResponseDtoStatusEnum valueOf(String name) =>
      _$financialPaymentPageItemResponseDtoStatusEnumValueOf(name);
}
