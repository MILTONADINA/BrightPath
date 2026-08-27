//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'payment_plan_schedule_item_response_dto.g.dart';

/// PaymentPlanScheduleItemResponseDto
///
/// Properties:
/// * [id]
/// * [installmentNumber]
/// * [dueDate]
/// * [amount]
/// * [status]
@BuiltValue()
abstract class PaymentPlanScheduleItemResponseDto
    implements
        Built<
          PaymentPlanScheduleItemResponseDto,
          PaymentPlanScheduleItemResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'installment_number')
  int get installmentNumber;

  @BuiltValueField(wireName: r'due_date')
  Date get dueDate;

  @BuiltValueField(wireName: r'amount')
  String get amount;

  @BuiltValueField(wireName: r'status')
  PaymentPlanScheduleItemResponseDtoStatusEnum get status;
  // enum statusEnum {  pending,  paid,  overdue,  };

  PaymentPlanScheduleItemResponseDto._();

  factory PaymentPlanScheduleItemResponseDto([
    void updates(PaymentPlanScheduleItemResponseDtoBuilder b),
  ]) = _$PaymentPlanScheduleItemResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PaymentPlanScheduleItemResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PaymentPlanScheduleItemResponseDto> get serializer =>
      _$PaymentPlanScheduleItemResponseDtoSerializer();
}

class _$PaymentPlanScheduleItemResponseDtoSerializer
    implements PrimitiveSerializer<PaymentPlanScheduleItemResponseDto> {
  @override
  final Iterable<Type> types = const [
    PaymentPlanScheduleItemResponseDto,
    _$PaymentPlanScheduleItemResponseDto,
  ];

  @override
  final String wireName = r'PaymentPlanScheduleItemResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PaymentPlanScheduleItemResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'installment_number';
    yield serializers.serialize(
      object.installmentNumber,
      specifiedType: const FullType(int),
    );
    yield r'due_date';
    yield serializers.serialize(
      object.dueDate,
      specifiedType: const FullType(Date),
    );
    yield r'amount';
    yield serializers.serialize(
      object.amount,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(
        PaymentPlanScheduleItemResponseDtoStatusEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PaymentPlanScheduleItemResponseDto object, {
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
    required PaymentPlanScheduleItemResponseDtoBuilder result,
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
        case r'installment_number':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.installmentNumber = valueDes;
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
                    specifiedType: const FullType(
                      PaymentPlanScheduleItemResponseDtoStatusEnum,
                    ),
                  )
                  as PaymentPlanScheduleItemResponseDtoStatusEnum;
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
  PaymentPlanScheduleItemResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PaymentPlanScheduleItemResponseDtoBuilder();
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

class PaymentPlanScheduleItemResponseDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'pending')
  static const PaymentPlanScheduleItemResponseDtoStatusEnum pending =
      _$paymentPlanScheduleItemResponseDtoStatusEnum_pending;
  @BuiltValueEnumConst(wireName: r'paid')
  static const PaymentPlanScheduleItemResponseDtoStatusEnum paid =
      _$paymentPlanScheduleItemResponseDtoStatusEnum_paid;
  @BuiltValueEnumConst(wireName: r'overdue')
  static const PaymentPlanScheduleItemResponseDtoStatusEnum overdue =
      _$paymentPlanScheduleItemResponseDtoStatusEnum_overdue;

  static Serializer<PaymentPlanScheduleItemResponseDtoStatusEnum>
  get serializer => _$paymentPlanScheduleItemResponseDtoStatusEnumSerializer;

  const PaymentPlanScheduleItemResponseDtoStatusEnum._(String name)
    : super(name);

  static BuiltSet<PaymentPlanScheduleItemResponseDtoStatusEnum> get values =>
      _$paymentPlanScheduleItemResponseDtoStatusEnumValues;
  static PaymentPlanScheduleItemResponseDtoStatusEnum valueOf(String name) =>
      _$paymentPlanScheduleItemResponseDtoStatusEnumValueOf(name);
}
