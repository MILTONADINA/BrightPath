//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_payment_dto.g.dart';

/// CreatePaymentDto
///
/// Properties:
/// * [receiptNumber] - Unique receipt number
/// * [studentId] - Student UUID
/// * [invoiceId] - Associated invoice UUID
/// * [amount] - Payment amount (minimum 0.01, maximum 10,000,000)
/// * [paymentMethod] - Payment method
/// * [paymentReference] - External payment reference
/// * [phoneNumber] - Phone number for mobile payments
/// * [paymentDate] - Date the payment was made
/// * [status] - Payment status
/// * [notes] - Additional notes
@BuiltValue()
abstract class CreatePaymentDto
    implements Built<CreatePaymentDto, CreatePaymentDtoBuilder> {
  /// Unique receipt number
  @BuiltValueField(wireName: r'receipt_number')
  String get receiptNumber;

  /// Student UUID
  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  /// Associated invoice UUID
  @BuiltValueField(wireName: r'invoice_id')
  String? get invoiceId;

  /// Payment amount (minimum 0.01, maximum 10,000,000)
  @BuiltValueField(wireName: r'amount')
  String get amount;

  /// Payment method
  @BuiltValueField(wireName: r'payment_method')
  CreatePaymentDtoPaymentMethodEnum get paymentMethod;
  // enum paymentMethodEnum {  mpesa,  bank_transfer,  cash,  cheque,  card,  mobile_money,  airtel_money,  mtn_momo,  mtn_mobile_money,  orange_money,  tigopesa,  stripe,  online,  manual_installment,  airtel,  mtn,  };

  /// External payment reference
  @BuiltValueField(wireName: r'payment_reference')
  String? get paymentReference;

  /// Phone number for mobile payments
  @BuiltValueField(wireName: r'phone_number')
  String? get phoneNumber;

  /// Date the payment was made
  @BuiltValueField(wireName: r'payment_date')
  String get paymentDate;

  /// Payment status
  @BuiltValueField(wireName: r'status')
  CreatePaymentDtoStatusEnum? get status;
  // enum statusEnum {  pending,  completed,  failed,  cancelled,  verified,  };

  /// Additional notes
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  CreatePaymentDto._();

  factory CreatePaymentDto([void updates(CreatePaymentDtoBuilder b)]) =
      _$CreatePaymentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreatePaymentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreatePaymentDto> get serializer =>
      _$CreatePaymentDtoSerializer();
}

class _$CreatePaymentDtoSerializer
    implements PrimitiveSerializer<CreatePaymentDto> {
  @override
  final Iterable<Type> types = const [CreatePaymentDto, _$CreatePaymentDto];

  @override
  final String wireName = r'CreatePaymentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreatePaymentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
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
    if (object.invoiceId != null) {
      yield r'invoice_id';
      yield serializers.serialize(
        object.invoiceId,
        specifiedType: const FullType(String),
      );
    }
    yield r'amount';
    yield serializers.serialize(
      object.amount,
      specifiedType: const FullType(String),
    );
    yield r'payment_method';
    yield serializers.serialize(
      object.paymentMethod,
      specifiedType: const FullType(CreatePaymentDtoPaymentMethodEnum),
    );
    if (object.paymentReference != null) {
      yield r'payment_reference';
      yield serializers.serialize(
        object.paymentReference,
        specifiedType: const FullType(String),
      );
    }
    if (object.phoneNumber != null) {
      yield r'phone_number';
      yield serializers.serialize(
        object.phoneNumber,
        specifiedType: const FullType(String),
      );
    }
    yield r'payment_date';
    yield serializers.serialize(
      object.paymentDate,
      specifiedType: const FullType(String),
    );
    if (object.status != null) {
      yield r'status';
      yield serializers.serialize(
        object.status,
        specifiedType: const FullType(CreatePaymentDtoStatusEnum),
      );
    }
    if (object.notes != null) {
      yield r'notes';
      yield serializers.serialize(
        object.notes,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreatePaymentDto object, {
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
    required CreatePaymentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
                    specifiedType: const FullType(String),
                  )
                  as String;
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
        case r'payment_method':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreatePaymentDtoPaymentMethodEnum,
                    ),
                  )
                  as CreatePaymentDtoPaymentMethodEnum;
          result.paymentMethod = valueDes;
          break;
        case r'payment_reference':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.paymentReference = valueDes;
          break;
        case r'phone_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.phoneNumber = valueDes;
          break;
        case r'payment_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.paymentDate = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(CreatePaymentDtoStatusEnum),
                  )
                  as CreatePaymentDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.notes = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreatePaymentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreatePaymentDtoBuilder();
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

class CreatePaymentDtoPaymentMethodEnum extends EnumClass {
  /// Payment method
  @BuiltValueEnumConst(wireName: r'mpesa')
  static const CreatePaymentDtoPaymentMethodEnum mpesa =
      _$createPaymentDtoPaymentMethodEnum_mpesa;

  /// Payment method
  @BuiltValueEnumConst(wireName: r'bank_transfer')
  static const CreatePaymentDtoPaymentMethodEnum bankTransfer =
      _$createPaymentDtoPaymentMethodEnum_bankTransfer;

  /// Payment method
  @BuiltValueEnumConst(wireName: r'cash')
  static const CreatePaymentDtoPaymentMethodEnum cash =
      _$createPaymentDtoPaymentMethodEnum_cash;

  /// Payment method
  @BuiltValueEnumConst(wireName: r'cheque')
  static const CreatePaymentDtoPaymentMethodEnum cheque =
      _$createPaymentDtoPaymentMethodEnum_cheque;

  /// Payment method
  @BuiltValueEnumConst(wireName: r'card')
  static const CreatePaymentDtoPaymentMethodEnum card =
      _$createPaymentDtoPaymentMethodEnum_card;

  /// Payment method
  @BuiltValueEnumConst(wireName: r'mobile_money')
  static const CreatePaymentDtoPaymentMethodEnum mobileMoney =
      _$createPaymentDtoPaymentMethodEnum_mobileMoney;

  /// Payment method
  @BuiltValueEnumConst(wireName: r'airtel_money')
  static const CreatePaymentDtoPaymentMethodEnum airtelMoney =
      _$createPaymentDtoPaymentMethodEnum_airtelMoney;

  /// Payment method
  @BuiltValueEnumConst(wireName: r'mtn_momo')
  static const CreatePaymentDtoPaymentMethodEnum mtnMomo =
      _$createPaymentDtoPaymentMethodEnum_mtnMomo;

  /// Payment method
  @BuiltValueEnumConst(wireName: r'mtn_mobile_money')
  static const CreatePaymentDtoPaymentMethodEnum mtnMobileMoney =
      _$createPaymentDtoPaymentMethodEnum_mtnMobileMoney;

  /// Payment method
  @BuiltValueEnumConst(wireName: r'orange_money')
  static const CreatePaymentDtoPaymentMethodEnum orangeMoney =
      _$createPaymentDtoPaymentMethodEnum_orangeMoney;

  /// Payment method
  @BuiltValueEnumConst(wireName: r'tigopesa')
  static const CreatePaymentDtoPaymentMethodEnum tigopesa =
      _$createPaymentDtoPaymentMethodEnum_tigopesa;

  /// Payment method
  @BuiltValueEnumConst(wireName: r'stripe')
  static const CreatePaymentDtoPaymentMethodEnum stripe =
      _$createPaymentDtoPaymentMethodEnum_stripe;

  /// Payment method
  @BuiltValueEnumConst(wireName: r'online')
  static const CreatePaymentDtoPaymentMethodEnum online =
      _$createPaymentDtoPaymentMethodEnum_online;

  /// Payment method
  @BuiltValueEnumConst(wireName: r'manual_installment')
  static const CreatePaymentDtoPaymentMethodEnum manualInstallment =
      _$createPaymentDtoPaymentMethodEnum_manualInstallment;

  /// Payment method
  @BuiltValueEnumConst(wireName: r'airtel')
  static const CreatePaymentDtoPaymentMethodEnum airtel =
      _$createPaymentDtoPaymentMethodEnum_airtel;

  /// Payment method
  @BuiltValueEnumConst(wireName: r'mtn')
  static const CreatePaymentDtoPaymentMethodEnum mtn =
      _$createPaymentDtoPaymentMethodEnum_mtn;

  static Serializer<CreatePaymentDtoPaymentMethodEnum> get serializer =>
      _$createPaymentDtoPaymentMethodEnumSerializer;

  const CreatePaymentDtoPaymentMethodEnum._(String name) : super(name);

  static BuiltSet<CreatePaymentDtoPaymentMethodEnum> get values =>
      _$createPaymentDtoPaymentMethodEnumValues;
  static CreatePaymentDtoPaymentMethodEnum valueOf(String name) =>
      _$createPaymentDtoPaymentMethodEnumValueOf(name);
}

class CreatePaymentDtoStatusEnum extends EnumClass {
  /// Payment status
  @BuiltValueEnumConst(wireName: r'pending')
  static const CreatePaymentDtoStatusEnum pending =
      _$createPaymentDtoStatusEnum_pending;

  /// Payment status
  @BuiltValueEnumConst(wireName: r'completed')
  static const CreatePaymentDtoStatusEnum completed =
      _$createPaymentDtoStatusEnum_completed;

  /// Payment status
  @BuiltValueEnumConst(wireName: r'failed')
  static const CreatePaymentDtoStatusEnum failed =
      _$createPaymentDtoStatusEnum_failed;

  /// Payment status
  @BuiltValueEnumConst(wireName: r'cancelled')
  static const CreatePaymentDtoStatusEnum cancelled =
      _$createPaymentDtoStatusEnum_cancelled;

  /// Payment status
  @BuiltValueEnumConst(wireName: r'verified')
  static const CreatePaymentDtoStatusEnum verified =
      _$createPaymentDtoStatusEnum_verified;

  static Serializer<CreatePaymentDtoStatusEnum> get serializer =>
      _$createPaymentDtoStatusEnumSerializer;

  const CreatePaymentDtoStatusEnum._(String name) : super(name);

  static BuiltSet<CreatePaymentDtoStatusEnum> get values =>
      _$createPaymentDtoStatusEnumValues;
  static CreatePaymentDtoStatusEnum valueOf(String name) =>
      _$createPaymentDtoStatusEnumValueOf(name);
}
