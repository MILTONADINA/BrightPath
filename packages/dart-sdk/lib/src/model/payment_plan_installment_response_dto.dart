//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'payment_plan_installment_response_dto.g.dart';

/// PaymentPlanInstallmentResponseDto
///
/// Properties:
/// * [id]
/// * [amount]
/// * [currency]
/// * [dueDate]
/// * [status]
/// * [paidDate]
@BuiltValue()
abstract class PaymentPlanInstallmentResponseDto
    implements
        Built<
          PaymentPlanInstallmentResponseDto,
          PaymentPlanInstallmentResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'amount')
  String get amount;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'due_date')
  Date get dueDate;

  @BuiltValueField(wireName: r'status')
  PaymentPlanInstallmentResponseDtoStatusEnum get status;
  // enum statusEnum {  pending,  paid,  overdue,  };

  @BuiltValueField(wireName: r'paid_date')
  Date? get paidDate;

  PaymentPlanInstallmentResponseDto._();

  factory PaymentPlanInstallmentResponseDto([
    void updates(PaymentPlanInstallmentResponseDtoBuilder b),
  ]) = _$PaymentPlanInstallmentResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PaymentPlanInstallmentResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PaymentPlanInstallmentResponseDto> get serializer =>
      _$PaymentPlanInstallmentResponseDtoSerializer();
}

class _$PaymentPlanInstallmentResponseDtoSerializer
    implements PrimitiveSerializer<PaymentPlanInstallmentResponseDto> {
  @override
  final Iterable<Type> types = const [
    PaymentPlanInstallmentResponseDto,
    _$PaymentPlanInstallmentResponseDto,
  ];

  @override
  final String wireName = r'PaymentPlanInstallmentResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PaymentPlanInstallmentResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'amount';
    yield serializers.serialize(
      object.amount,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'due_date';
    yield serializers.serialize(
      object.dueDate,
      specifiedType: const FullType(Date),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(
        PaymentPlanInstallmentResponseDtoStatusEnum,
      ),
    );
    yield r'paid_date';
    yield object.paidDate == null
        ? null
        : serializers.serialize(
            object.paidDate,
            specifiedType: const FullType.nullable(Date),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    PaymentPlanInstallmentResponseDto object, {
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
    required PaymentPlanInstallmentResponseDtoBuilder result,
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
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currency = valueDes;
          break;
        case r'due_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.dueDate = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PaymentPlanInstallmentResponseDtoStatusEnum,
                    ),
                  )
                  as PaymentPlanInstallmentResponseDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'paid_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(Date),
                  )
                  as Date?;
          if (valueDes == null) continue;
          result.paidDate = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PaymentPlanInstallmentResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PaymentPlanInstallmentResponseDtoBuilder();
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

class PaymentPlanInstallmentResponseDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'pending')
  static const PaymentPlanInstallmentResponseDtoStatusEnum pending =
      _$paymentPlanInstallmentResponseDtoStatusEnum_pending;
  @BuiltValueEnumConst(wireName: r'paid')
  static const PaymentPlanInstallmentResponseDtoStatusEnum paid =
      _$paymentPlanInstallmentResponseDtoStatusEnum_paid;
  @BuiltValueEnumConst(wireName: r'overdue')
  static const PaymentPlanInstallmentResponseDtoStatusEnum overdue =
      _$paymentPlanInstallmentResponseDtoStatusEnum_overdue;

  static Serializer<PaymentPlanInstallmentResponseDtoStatusEnum>
  get serializer => _$paymentPlanInstallmentResponseDtoStatusEnumSerializer;

  const PaymentPlanInstallmentResponseDtoStatusEnum._(String name)
    : super(name);

  static BuiltSet<PaymentPlanInstallmentResponseDtoStatusEnum> get values =>
      _$paymentPlanInstallmentResponseDtoStatusEnumValues;
  static PaymentPlanInstallmentResponseDtoStatusEnum valueOf(String name) =>
      _$paymentPlanInstallmentResponseDtoStatusEnumValueOf(name);
}
