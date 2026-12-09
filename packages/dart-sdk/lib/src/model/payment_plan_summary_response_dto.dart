//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/payment_plan_schedule_item_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'payment_plan_summary_response_dto.g.dart';

/// PaymentPlanSummaryResponseDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [studentId]
/// * [totalAmount]
/// * [currency]
/// * [installments]
/// * [frequency]
/// * [status]
/// * [paymentSchedule]
/// * [createdAt]
@BuiltValue()
abstract class PaymentPlanSummaryResponseDto
    implements
        Built<
          PaymentPlanSummaryResponseDto,
          PaymentPlanSummaryResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'total_amount')
  String get totalAmount;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'installments')
  int get installments;

  @BuiltValueField(wireName: r'frequency')
  PaymentPlanSummaryResponseDtoFrequencyEnum get frequency;
  // enum frequencyEnum {  monthly,  weekly,  termly,  };

  @BuiltValueField(wireName: r'status')
  PaymentPlanSummaryResponseDtoStatusEnum get status;
  // enum statusEnum {  active,  completed,  cancelled,  };

  @BuiltValueField(wireName: r'payment_schedule')
  BuiltList<PaymentPlanScheduleItemResponseDto> get paymentSchedule;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  PaymentPlanSummaryResponseDto._();

  factory PaymentPlanSummaryResponseDto([
    void updates(PaymentPlanSummaryResponseDtoBuilder b),
  ]) = _$PaymentPlanSummaryResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PaymentPlanSummaryResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PaymentPlanSummaryResponseDto> get serializer =>
      _$PaymentPlanSummaryResponseDtoSerializer();
}

class _$PaymentPlanSummaryResponseDtoSerializer
    implements PrimitiveSerializer<PaymentPlanSummaryResponseDto> {
  @override
  final Iterable<Type> types = const [
    PaymentPlanSummaryResponseDto,
    _$PaymentPlanSummaryResponseDto,
  ];

  @override
  final String wireName = r'PaymentPlanSummaryResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PaymentPlanSummaryResponseDto object, {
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
    yield r'total_amount';
    yield serializers.serialize(
      object.totalAmount,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'installments';
    yield serializers.serialize(
      object.installments,
      specifiedType: const FullType(int),
    );
    yield r'frequency';
    yield serializers.serialize(
      object.frequency,
      specifiedType: const FullType(PaymentPlanSummaryResponseDtoFrequencyEnum),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(PaymentPlanSummaryResponseDtoStatusEnum),
    );
    yield r'payment_schedule';
    yield serializers.serialize(
      object.paymentSchedule,
      specifiedType: const FullType(BuiltList, [
        FullType(PaymentPlanScheduleItemResponseDto),
      ]),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PaymentPlanSummaryResponseDto object, {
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
    required PaymentPlanSummaryResponseDtoBuilder result,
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
        case r'total_amount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.totalAmount = valueDes;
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
        case r'installments':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.installments = valueDes;
          break;
        case r'frequency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PaymentPlanSummaryResponseDtoFrequencyEnum,
                    ),
                  )
                  as PaymentPlanSummaryResponseDtoFrequencyEnum;
          result.frequency = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PaymentPlanSummaryResponseDtoStatusEnum,
                    ),
                  )
                  as PaymentPlanSummaryResponseDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'payment_schedule':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(PaymentPlanScheduleItemResponseDto),
                    ]),
                  )
                  as BuiltList<PaymentPlanScheduleItemResponseDto>;
          result.paymentSchedule.replace(valueDes);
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PaymentPlanSummaryResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PaymentPlanSummaryResponseDtoBuilder();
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

class PaymentPlanSummaryResponseDtoFrequencyEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'monthly')
  static const PaymentPlanSummaryResponseDtoFrequencyEnum monthly =
      _$paymentPlanSummaryResponseDtoFrequencyEnum_monthly;
  @BuiltValueEnumConst(wireName: r'weekly')
  static const PaymentPlanSummaryResponseDtoFrequencyEnum weekly =
      _$paymentPlanSummaryResponseDtoFrequencyEnum_weekly;
  @BuiltValueEnumConst(wireName: r'termly')
  static const PaymentPlanSummaryResponseDtoFrequencyEnum termly =
      _$paymentPlanSummaryResponseDtoFrequencyEnum_termly;

  static Serializer<PaymentPlanSummaryResponseDtoFrequencyEnum>
  get serializer => _$paymentPlanSummaryResponseDtoFrequencyEnumSerializer;

  const PaymentPlanSummaryResponseDtoFrequencyEnum._(String name) : super(name);

  static BuiltSet<PaymentPlanSummaryResponseDtoFrequencyEnum> get values =>
      _$paymentPlanSummaryResponseDtoFrequencyEnumValues;
  static PaymentPlanSummaryResponseDtoFrequencyEnum valueOf(String name) =>
      _$paymentPlanSummaryResponseDtoFrequencyEnumValueOf(name);
}

class PaymentPlanSummaryResponseDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'active')
  static const PaymentPlanSummaryResponseDtoStatusEnum active =
      _$paymentPlanSummaryResponseDtoStatusEnum_active;
  @BuiltValueEnumConst(wireName: r'completed')
  static const PaymentPlanSummaryResponseDtoStatusEnum completed =
      _$paymentPlanSummaryResponseDtoStatusEnum_completed;
  @BuiltValueEnumConst(wireName: r'cancelled')
  static const PaymentPlanSummaryResponseDtoStatusEnum cancelled =
      _$paymentPlanSummaryResponseDtoStatusEnum_cancelled;

  static Serializer<PaymentPlanSummaryResponseDtoStatusEnum> get serializer =>
      _$paymentPlanSummaryResponseDtoStatusEnumSerializer;

  const PaymentPlanSummaryResponseDtoStatusEnum._(String name) : super(name);

  static BuiltSet<PaymentPlanSummaryResponseDtoStatusEnum> get values =>
      _$paymentPlanSummaryResponseDtoStatusEnumValues;
  static PaymentPlanSummaryResponseDtoStatusEnum valueOf(String name) =>
      _$paymentPlanSummaryResponseDtoStatusEnumValueOf(name);
}
