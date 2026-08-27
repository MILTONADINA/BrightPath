//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_payment_dto.g.dart';

/// UpdatePaymentDto
///
/// Properties:
/// * [amount] - Exact decimal payment amount
/// * [status] - Payment status
/// * [paymentMethod] - Payment method
/// * [paymentReference] - External payment reference
/// * [receiptNumber] - Receipt number
/// * [invoiceId] - Associated invoice UUID
/// * [paymentDate] - Payment date (ISO)
/// * [notes] - Free-text notes
/// * [metadata] - Opaque gateway/refund metadata stored on the payment
@BuiltValue()
abstract class UpdatePaymentDto
    implements Built<UpdatePaymentDto, UpdatePaymentDtoBuilder> {
  /// Exact decimal payment amount
  @BuiltValueField(wireName: r'amount')
  String? get amount;

  /// Payment status
  @BuiltValueField(wireName: r'status')
  UpdatePaymentDtoStatusEnum? get status;
  // enum statusEnum {  pending,  completed,  failed,  cancelled,  verified,  };

  /// Payment method
  @BuiltValueField(wireName: r'payment_method')
  UpdatePaymentDtoPaymentMethodEnum? get paymentMethod;
  // enum paymentMethodEnum {  mpesa,  bank_transfer,  cash,  cheque,  card,  mobile_money,  airtel_money,  mtn_momo,  mtn_mobile_money,  orange_money,  tigopesa,  stripe,  online,  manual_installment,  airtel,  mtn,  };

  /// External payment reference
  @BuiltValueField(wireName: r'payment_reference')
  String? get paymentReference;

  /// Receipt number
  @BuiltValueField(wireName: r'receipt_number')
  String? get receiptNumber;

  /// Associated invoice UUID
  @BuiltValueField(wireName: r'invoice_id')
  String? get invoiceId;

  /// Payment date (ISO)
  @BuiltValueField(wireName: r'payment_date')
  String? get paymentDate;

  /// Free-text notes
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  /// Opaque gateway/refund metadata stored on the payment
  @BuiltValueField(wireName: r'metadata')
  BuiltMap<String, JsonObject?>? get metadata;

  UpdatePaymentDto._();

  factory UpdatePaymentDto([void updates(UpdatePaymentDtoBuilder b)]) =
      _$UpdatePaymentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdatePaymentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdatePaymentDto> get serializer =>
      _$UpdatePaymentDtoSerializer();
}

class _$UpdatePaymentDtoSerializer
    implements PrimitiveSerializer<UpdatePaymentDto> {
  @override
  final Iterable<Type> types = const [UpdatePaymentDto, _$UpdatePaymentDto];

  @override
  final String wireName = r'UpdatePaymentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdatePaymentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.amount != null) {
      yield r'amount';
      yield serializers.serialize(
        object.amount,
        specifiedType: const FullType(String),
      );
    }
    if (object.status != null) {
      yield r'status';
      yield serializers.serialize(
        object.status,
        specifiedType: const FullType(UpdatePaymentDtoStatusEnum),
      );
    }
    if (object.paymentMethod != null) {
      yield r'payment_method';
      yield serializers.serialize(
        object.paymentMethod,
        specifiedType: const FullType(UpdatePaymentDtoPaymentMethodEnum),
      );
    }
    if (object.paymentReference != null) {
      yield r'payment_reference';
      yield serializers.serialize(
        object.paymentReference,
        specifiedType: const FullType(String),
      );
    }
    if (object.receiptNumber != null) {
      yield r'receipt_number';
      yield serializers.serialize(
        object.receiptNumber,
        specifiedType: const FullType(String),
      );
    }
    if (object.invoiceId != null) {
      yield r'invoice_id';
      yield serializers.serialize(
        object.invoiceId,
        specifiedType: const FullType(String),
      );
    }
    if (object.paymentDate != null) {
      yield r'payment_date';
      yield serializers.serialize(
        object.paymentDate,
        specifiedType: const FullType(String),
      );
    }
    if (object.notes != null) {
      yield r'notes';
      yield serializers.serialize(
        object.notes,
        specifiedType: const FullType(String),
      );
    }
    if (object.metadata != null) {
      yield r'metadata';
      yield serializers.serialize(
        object.metadata,
        specifiedType: const FullType(BuiltMap, [
          FullType(String),
          FullType.nullable(JsonObject),
        ]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdatePaymentDto object, {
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
    required UpdatePaymentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'amount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.amount = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(UpdatePaymentDtoStatusEnum),
                  )
                  as UpdatePaymentDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'payment_method':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UpdatePaymentDtoPaymentMethodEnum,
                    ),
                  )
                  as UpdatePaymentDtoPaymentMethodEnum;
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
        case r'receipt_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.receiptNumber = valueDes;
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
        case r'payment_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.paymentDate = valueDes;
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
        case r'metadata':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>;
          result.metadata.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdatePaymentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdatePaymentDtoBuilder();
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

class UpdatePaymentDtoStatusEnum extends EnumClass {
  /// Payment status
  @BuiltValueEnumConst(wireName: r'pending')
  static const UpdatePaymentDtoStatusEnum pending =
      _$updatePaymentDtoStatusEnum_pending;

  /// Payment status
  @BuiltValueEnumConst(wireName: r'completed')
  static const UpdatePaymentDtoStatusEnum completed =
      _$updatePaymentDtoStatusEnum_completed;

  /// Payment status
  @BuiltValueEnumConst(wireName: r'failed')
  static const UpdatePaymentDtoStatusEnum failed =
      _$updatePaymentDtoStatusEnum_failed;

  /// Payment status
  @BuiltValueEnumConst(wireName: r'cancelled')
  static const UpdatePaymentDtoStatusEnum cancelled =
      _$updatePaymentDtoStatusEnum_cancelled;

  /// Payment status
  @BuiltValueEnumConst(wireName: r'verified')
  static const UpdatePaymentDtoStatusEnum verified =
      _$updatePaymentDtoStatusEnum_verified;

  static Serializer<UpdatePaymentDtoStatusEnum> get serializer =>
      _$updatePaymentDtoStatusEnumSerializer;

  const UpdatePaymentDtoStatusEnum._(String name) : super(name);

  static BuiltSet<UpdatePaymentDtoStatusEnum> get values =>
      _$updatePaymentDtoStatusEnumValues;
  static UpdatePaymentDtoStatusEnum valueOf(String name) =>
      _$updatePaymentDtoStatusEnumValueOf(name);
}

class UpdatePaymentDtoPaymentMethodEnum extends EnumClass {
  /// Payment method
  @BuiltValueEnumConst(wireName: r'mpesa')
  static const UpdatePaymentDtoPaymentMethodEnum mpesa =
      _$updatePaymentDtoPaymentMethodEnum_mpesa;

  /// Payment method
  @BuiltValueEnumConst(wireName: r'bank_transfer')
  static const UpdatePaymentDtoPaymentMethodEnum bankTransfer =
      _$updatePaymentDtoPaymentMethodEnum_bankTransfer;

  /// Payment method
  @BuiltValueEnumConst(wireName: r'cash')
  static const UpdatePaymentDtoPaymentMethodEnum cash =
      _$updatePaymentDtoPaymentMethodEnum_cash;

  /// Payment method
  @BuiltValueEnumConst(wireName: r'cheque')
  static const UpdatePaymentDtoPaymentMethodEnum cheque =
      _$updatePaymentDtoPaymentMethodEnum_cheque;

  /// Payment method
  @BuiltValueEnumConst(wireName: r'card')
  static const UpdatePaymentDtoPaymentMethodEnum card =
      _$updatePaymentDtoPaymentMethodEnum_card;

  /// Payment method
  @BuiltValueEnumConst(wireName: r'mobile_money')
  static const UpdatePaymentDtoPaymentMethodEnum mobileMoney =
      _$updatePaymentDtoPaymentMethodEnum_mobileMoney;

  /// Payment method
  @BuiltValueEnumConst(wireName: r'airtel_money')
  static const UpdatePaymentDtoPaymentMethodEnum airtelMoney =
      _$updatePaymentDtoPaymentMethodEnum_airtelMoney;

  /// Payment method
  @BuiltValueEnumConst(wireName: r'mtn_momo')
  static const UpdatePaymentDtoPaymentMethodEnum mtnMomo =
      _$updatePaymentDtoPaymentMethodEnum_mtnMomo;

  /// Payment method
  @BuiltValueEnumConst(wireName: r'mtn_mobile_money')
  static const UpdatePaymentDtoPaymentMethodEnum mtnMobileMoney =
      _$updatePaymentDtoPaymentMethodEnum_mtnMobileMoney;

  /// Payment method
  @BuiltValueEnumConst(wireName: r'orange_money')
  static const UpdatePaymentDtoPaymentMethodEnum orangeMoney =
      _$updatePaymentDtoPaymentMethodEnum_orangeMoney;

  /// Payment method
  @BuiltValueEnumConst(wireName: r'tigopesa')
  static const UpdatePaymentDtoPaymentMethodEnum tigopesa =
      _$updatePaymentDtoPaymentMethodEnum_tigopesa;

  /// Payment method
  @BuiltValueEnumConst(wireName: r'stripe')
  static const UpdatePaymentDtoPaymentMethodEnum stripe =
      _$updatePaymentDtoPaymentMethodEnum_stripe;

  /// Payment method
  @BuiltValueEnumConst(wireName: r'online')
  static const UpdatePaymentDtoPaymentMethodEnum online =
      _$updatePaymentDtoPaymentMethodEnum_online;

  /// Payment method
  @BuiltValueEnumConst(wireName: r'manual_installment')
  static const UpdatePaymentDtoPaymentMethodEnum manualInstallment =
      _$updatePaymentDtoPaymentMethodEnum_manualInstallment;

  /// Payment method
  @BuiltValueEnumConst(wireName: r'airtel')
  static const UpdatePaymentDtoPaymentMethodEnum airtel =
      _$updatePaymentDtoPaymentMethodEnum_airtel;

  /// Payment method
  @BuiltValueEnumConst(wireName: r'mtn')
  static const UpdatePaymentDtoPaymentMethodEnum mtn =
      _$updatePaymentDtoPaymentMethodEnum_mtn;

  static Serializer<UpdatePaymentDtoPaymentMethodEnum> get serializer =>
      _$updatePaymentDtoPaymentMethodEnumSerializer;

  const UpdatePaymentDtoPaymentMethodEnum._(String name) : super(name);

  static BuiltSet<UpdatePaymentDtoPaymentMethodEnum> get values =>
      _$updatePaymentDtoPaymentMethodEnumValues;
  static UpdatePaymentDtoPaymentMethodEnum valueOf(String name) =>
      _$updatePaymentDtoPaymentMethodEnumValueOf(name);
}
