//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'manual_invoice_settlement_dto.g.dart';

/// ManualInvoiceSettlementDto
///
/// Properties:
/// * [amount] - Amount settled, exact decimal string with two places. Refused above the outstanding balance.
/// * [paymentMethod] - How the payer settled the invoice.
/// * [studentId] - The learner the payment is recorded against. Must be the invoice learner, or the settlement is refused.
/// * [currency] - ISO 4217 currency the payer paid in. Must equal the invoice currency, or the settlement is refused.
/// * [receiptOrBankReference] - Receipt number (cash) or bank transfer reference (bank_transfer), 3 to 100 letters, digits, \".\", \"_\", \"/\" or \"-\". Unique per school and payment method; a reused reference is refused.
/// * [capturedDate] - The date the cash or bank amount was captured (YYYY-MM-DD, not in the future). It is the payment date.
/// * [evidenceReference] - Custody or evidence provenance: the receipt book page, deposit slip or bank statement line the entry was checked against. 3 to 200 characters.
@BuiltValue()
abstract class ManualInvoiceSettlementDto
    implements
        Built<ManualInvoiceSettlementDto, ManualInvoiceSettlementDtoBuilder> {
  /// Amount settled, exact decimal string with two places. Refused above the outstanding balance.
  @BuiltValueField(wireName: r'amount')
  String get amount;

  /// How the payer settled the invoice.
  @BuiltValueField(wireName: r'payment_method')
  ManualInvoiceSettlementDtoPaymentMethodEnum get paymentMethod;
  // enum paymentMethodEnum {  cash,  bank_transfer,  };

  /// The learner the payment is recorded against. Must be the invoice learner, or the settlement is refused.
  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  /// ISO 4217 currency the payer paid in. Must equal the invoice currency, or the settlement is refused.
  @BuiltValueField(wireName: r'currency')
  String get currency;

  /// Receipt number (cash) or bank transfer reference (bank_transfer), 3 to 100 letters, digits, \".\", \"_\", \"/\" or \"-\". Unique per school and payment method; a reused reference is refused.
  @BuiltValueField(wireName: r'receipt_or_bank_reference')
  String get receiptOrBankReference;

  /// The date the cash or bank amount was captured (YYYY-MM-DD, not in the future). It is the payment date.
  @BuiltValueField(wireName: r'captured_date')
  Date get capturedDate;

  /// Custody or evidence provenance: the receipt book page, deposit slip or bank statement line the entry was checked against. 3 to 200 characters.
  @BuiltValueField(wireName: r'evidence_reference')
  String get evidenceReference;

  ManualInvoiceSettlementDto._();

  factory ManualInvoiceSettlementDto([
    void updates(ManualInvoiceSettlementDtoBuilder b),
  ]) = _$ManualInvoiceSettlementDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ManualInvoiceSettlementDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ManualInvoiceSettlementDto> get serializer =>
      _$ManualInvoiceSettlementDtoSerializer();
}

class _$ManualInvoiceSettlementDtoSerializer
    implements PrimitiveSerializer<ManualInvoiceSettlementDto> {
  @override
  final Iterable<Type> types = const [
    ManualInvoiceSettlementDto,
    _$ManualInvoiceSettlementDto,
  ];

  @override
  final String wireName = r'ManualInvoiceSettlementDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ManualInvoiceSettlementDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'amount';
    yield serializers.serialize(
      object.amount,
      specifiedType: const FullType(String),
    );
    yield r'payment_method';
    yield serializers.serialize(
      object.paymentMethod,
      specifiedType: const FullType(
        ManualInvoiceSettlementDtoPaymentMethodEnum,
      ),
    );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'receipt_or_bank_reference';
    yield serializers.serialize(
      object.receiptOrBankReference,
      specifiedType: const FullType(String),
    );
    yield r'captured_date';
    yield serializers.serialize(
      object.capturedDate,
      specifiedType: const FullType(Date),
    );
    yield r'evidence_reference';
    yield serializers.serialize(
      object.evidenceReference,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ManualInvoiceSettlementDto object, {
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
    required ManualInvoiceSettlementDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'amount':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.amount = valueDes;
          break;
        case r'payment_method':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
              ManualInvoiceSettlementDtoPaymentMethodEnum,
            ),
          ) as ManualInvoiceSettlementDtoPaymentMethodEnum;
          result.paymentMethod = valueDes;
          break;
        case r'student_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.studentId = valueDes;
          break;
        case r'currency':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.currency = valueDes;
          break;
        case r'receipt_or_bank_reference':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.receiptOrBankReference = valueDes;
          break;
        case r'captured_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(Date),
          ) as Date;
          result.capturedDate = valueDes;
          break;
        case r'evidence_reference':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.evidenceReference = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ManualInvoiceSettlementDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ManualInvoiceSettlementDtoBuilder();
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

class ManualInvoiceSettlementDtoPaymentMethodEnum extends EnumClass {
  /// How the payer settled the invoice.
  @BuiltValueEnumConst(wireName: r'cash')
  static const ManualInvoiceSettlementDtoPaymentMethodEnum cash =
      _$manualInvoiceSettlementDtoPaymentMethodEnum_cash;

  /// How the payer settled the invoice.
  @BuiltValueEnumConst(wireName: r'bank_transfer')
  static const ManualInvoiceSettlementDtoPaymentMethodEnum bankTransfer =
      _$manualInvoiceSettlementDtoPaymentMethodEnum_bankTransfer;

  static Serializer<ManualInvoiceSettlementDtoPaymentMethodEnum>
  get serializer => _$manualInvoiceSettlementDtoPaymentMethodEnumSerializer;

  const ManualInvoiceSettlementDtoPaymentMethodEnum._(String name)
    : super(name);

  static BuiltSet<ManualInvoiceSettlementDtoPaymentMethodEnum> get values =>
      _$manualInvoiceSettlementDtoPaymentMethodEnumValues;
  static ManualInvoiceSettlementDtoPaymentMethodEnum valueOf(String name) =>
      _$manualInvoiceSettlementDtoPaymentMethodEnumValueOf(name);
}
