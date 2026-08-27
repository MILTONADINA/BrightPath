//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'refund_payment_summary_dto.g.dart';

/// RefundPaymentSummaryDto
///
/// Properties:
/// * [id]
/// * [receiptNumber]
/// * [amount]
/// * [paymentMethod]
/// * [paymentDate]
/// * [status]
@BuiltValue()
abstract class RefundPaymentSummaryDto
    implements Built<RefundPaymentSummaryDto, RefundPaymentSummaryDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'receipt_number')
  String get receiptNumber;

  @BuiltValueField(wireName: r'amount')
  String get amount;

  @BuiltValueField(wireName: r'payment_method')
  RefundPaymentSummaryDtoPaymentMethodEnum get paymentMethod;
  // enum paymentMethodEnum {  mpesa,  bank_transfer,  cash,  cheque,  card,  mobile_money,  airtel_money,  mtn_momo,  mtn_mobile_money,  orange_money,  tigopesa,  stripe,  online,  manual_installment,  airtel,  mtn,  };

  @BuiltValueField(wireName: r'payment_date')
  DateTime get paymentDate;

  @BuiltValueField(wireName: r'status')
  RefundPaymentSummaryDtoStatusEnum get status;
  // enum statusEnum {  pending,  completed,  failed,  cancelled,  refunded,  verified,  disputed,  rejected,  flagged,  };

  RefundPaymentSummaryDto._();

  factory RefundPaymentSummaryDto([
    void updates(RefundPaymentSummaryDtoBuilder b),
  ]) = _$RefundPaymentSummaryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RefundPaymentSummaryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RefundPaymentSummaryDto> get serializer =>
      _$RefundPaymentSummaryDtoSerializer();
}

class _$RefundPaymentSummaryDtoSerializer
    implements PrimitiveSerializer<RefundPaymentSummaryDto> {
  @override
  final Iterable<Type> types = const [
    RefundPaymentSummaryDto,
    _$RefundPaymentSummaryDto,
  ];

  @override
  final String wireName = r'RefundPaymentSummaryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RefundPaymentSummaryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'receipt_number';
    yield serializers.serialize(
      object.receiptNumber,
      specifiedType: const FullType(String),
    );
    yield r'amount';
    yield serializers.serialize(
      object.amount,
      specifiedType: const FullType(String),
    );
    yield r'payment_method';
    yield serializers.serialize(
      object.paymentMethod,
      specifiedType: const FullType(RefundPaymentSummaryDtoPaymentMethodEnum),
    );
    yield r'payment_date';
    yield serializers.serialize(
      object.paymentDate,
      specifiedType: const FullType(DateTime),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(RefundPaymentSummaryDtoStatusEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RefundPaymentSummaryDto object, {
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
    required RefundPaymentSummaryDtoBuilder result,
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
        case r'receipt_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.receiptNumber = valueDes;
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
                      RefundPaymentSummaryDtoPaymentMethodEnum,
                    ),
                  )
                  as RefundPaymentSummaryDtoPaymentMethodEnum;
          result.paymentMethod = valueDes;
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
                      RefundPaymentSummaryDtoStatusEnum,
                    ),
                  )
                  as RefundPaymentSummaryDtoStatusEnum;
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
  RefundPaymentSummaryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RefundPaymentSummaryDtoBuilder();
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

class RefundPaymentSummaryDtoPaymentMethodEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'mpesa')
  static const RefundPaymentSummaryDtoPaymentMethodEnum mpesa =
      _$refundPaymentSummaryDtoPaymentMethodEnum_mpesa;
  @BuiltValueEnumConst(wireName: r'bank_transfer')
  static const RefundPaymentSummaryDtoPaymentMethodEnum bankTransfer =
      _$refundPaymentSummaryDtoPaymentMethodEnum_bankTransfer;
  @BuiltValueEnumConst(wireName: r'cash')
  static const RefundPaymentSummaryDtoPaymentMethodEnum cash =
      _$refundPaymentSummaryDtoPaymentMethodEnum_cash;
  @BuiltValueEnumConst(wireName: r'cheque')
  static const RefundPaymentSummaryDtoPaymentMethodEnum cheque =
      _$refundPaymentSummaryDtoPaymentMethodEnum_cheque;
  @BuiltValueEnumConst(wireName: r'card')
  static const RefundPaymentSummaryDtoPaymentMethodEnum card =
      _$refundPaymentSummaryDtoPaymentMethodEnum_card;
  @BuiltValueEnumConst(wireName: r'mobile_money')
  static const RefundPaymentSummaryDtoPaymentMethodEnum mobileMoney =
      _$refundPaymentSummaryDtoPaymentMethodEnum_mobileMoney;
  @BuiltValueEnumConst(wireName: r'airtel_money')
  static const RefundPaymentSummaryDtoPaymentMethodEnum airtelMoney =
      _$refundPaymentSummaryDtoPaymentMethodEnum_airtelMoney;
  @BuiltValueEnumConst(wireName: r'mtn_momo')
  static const RefundPaymentSummaryDtoPaymentMethodEnum mtnMomo =
      _$refundPaymentSummaryDtoPaymentMethodEnum_mtnMomo;
  @BuiltValueEnumConst(wireName: r'mtn_mobile_money')
  static const RefundPaymentSummaryDtoPaymentMethodEnum mtnMobileMoney =
      _$refundPaymentSummaryDtoPaymentMethodEnum_mtnMobileMoney;
  @BuiltValueEnumConst(wireName: r'orange_money')
  static const RefundPaymentSummaryDtoPaymentMethodEnum orangeMoney =
      _$refundPaymentSummaryDtoPaymentMethodEnum_orangeMoney;
  @BuiltValueEnumConst(wireName: r'tigopesa')
  static const RefundPaymentSummaryDtoPaymentMethodEnum tigopesa =
      _$refundPaymentSummaryDtoPaymentMethodEnum_tigopesa;
  @BuiltValueEnumConst(wireName: r'stripe')
  static const RefundPaymentSummaryDtoPaymentMethodEnum stripe =
      _$refundPaymentSummaryDtoPaymentMethodEnum_stripe;
  @BuiltValueEnumConst(wireName: r'online')
  static const RefundPaymentSummaryDtoPaymentMethodEnum online =
      _$refundPaymentSummaryDtoPaymentMethodEnum_online;
  @BuiltValueEnumConst(wireName: r'manual_installment')
  static const RefundPaymentSummaryDtoPaymentMethodEnum manualInstallment =
      _$refundPaymentSummaryDtoPaymentMethodEnum_manualInstallment;
  @BuiltValueEnumConst(wireName: r'airtel')
  static const RefundPaymentSummaryDtoPaymentMethodEnum airtel =
      _$refundPaymentSummaryDtoPaymentMethodEnum_airtel;
  @BuiltValueEnumConst(wireName: r'mtn')
  static const RefundPaymentSummaryDtoPaymentMethodEnum mtn =
      _$refundPaymentSummaryDtoPaymentMethodEnum_mtn;

  static Serializer<RefundPaymentSummaryDtoPaymentMethodEnum> get serializer =>
      _$refundPaymentSummaryDtoPaymentMethodEnumSerializer;

  const RefundPaymentSummaryDtoPaymentMethodEnum._(String name) : super(name);

  static BuiltSet<RefundPaymentSummaryDtoPaymentMethodEnum> get values =>
      _$refundPaymentSummaryDtoPaymentMethodEnumValues;
  static RefundPaymentSummaryDtoPaymentMethodEnum valueOf(String name) =>
      _$refundPaymentSummaryDtoPaymentMethodEnumValueOf(name);
}

class RefundPaymentSummaryDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'pending')
  static const RefundPaymentSummaryDtoStatusEnum pending =
      _$refundPaymentSummaryDtoStatusEnum_pending;
  @BuiltValueEnumConst(wireName: r'completed')
  static const RefundPaymentSummaryDtoStatusEnum completed =
      _$refundPaymentSummaryDtoStatusEnum_completed;
  @BuiltValueEnumConst(wireName: r'failed')
  static const RefundPaymentSummaryDtoStatusEnum failed =
      _$refundPaymentSummaryDtoStatusEnum_failed;
  @BuiltValueEnumConst(wireName: r'cancelled')
  static const RefundPaymentSummaryDtoStatusEnum cancelled =
      _$refundPaymentSummaryDtoStatusEnum_cancelled;
  @BuiltValueEnumConst(wireName: r'refunded')
  static const RefundPaymentSummaryDtoStatusEnum refunded =
      _$refundPaymentSummaryDtoStatusEnum_refunded;
  @BuiltValueEnumConst(wireName: r'verified')
  static const RefundPaymentSummaryDtoStatusEnum verified =
      _$refundPaymentSummaryDtoStatusEnum_verified;
  @BuiltValueEnumConst(wireName: r'disputed')
  static const RefundPaymentSummaryDtoStatusEnum disputed =
      _$refundPaymentSummaryDtoStatusEnum_disputed;
  @BuiltValueEnumConst(wireName: r'rejected')
  static const RefundPaymentSummaryDtoStatusEnum rejected =
      _$refundPaymentSummaryDtoStatusEnum_rejected;
  @BuiltValueEnumConst(wireName: r'flagged')
  static const RefundPaymentSummaryDtoStatusEnum flagged =
      _$refundPaymentSummaryDtoStatusEnum_flagged;

  static Serializer<RefundPaymentSummaryDtoStatusEnum> get serializer =>
      _$refundPaymentSummaryDtoStatusEnumSerializer;

  const RefundPaymentSummaryDtoStatusEnum._(String name) : super(name);

  static BuiltSet<RefundPaymentSummaryDtoStatusEnum> get values =>
      _$refundPaymentSummaryDtoStatusEnumValues;
  static RefundPaymentSummaryDtoStatusEnum valueOf(String name) =>
      _$refundPaymentSummaryDtoStatusEnumValueOf(name);
}
