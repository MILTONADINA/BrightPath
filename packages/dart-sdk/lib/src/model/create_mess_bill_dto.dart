//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_mess_bill_dto.g.dart';

/// CreateMessBillDto
///
/// Properties:
/// * [hostelAllocationId] - Hostel allocation ID
/// * [billingPeriodStart] - Billing period start date
/// * [billingPeriodEnd] - Billing period end date
/// * [mealPlanType] - Meal plan type
/// * [totalAmount] - Total bill amount
/// * [amountPaid] - Amount already paid
/// * [paymentStatus] - Payment status
/// * [mealsConsumed] - Number of meals consumed
/// * [dueDate] - Payment due date
/// * [notes] - Additional notes
@BuiltValue()
abstract class CreateMessBillDto implements Built<CreateMessBillDto, CreateMessBillDtoBuilder> {
  /// Hostel allocation ID
  @BuiltValueField(wireName: r'hostel_allocation_id')
  String get hostelAllocationId;

  /// Billing period start date
  @BuiltValueField(wireName: r'billing_period_start')
  String get billingPeriodStart;

  /// Billing period end date
  @BuiltValueField(wireName: r'billing_period_end')
  String get billingPeriodEnd;

  /// Meal plan type
  @BuiltValueField(wireName: r'meal_plan_type')
  String? get mealPlanType;

  /// Total bill amount
  @BuiltValueField(wireName: r'total_amount')
  num get totalAmount;

  /// Amount already paid
  @BuiltValueField(wireName: r'amount_paid')
  num? get amountPaid;

  /// Payment status
  @BuiltValueField(wireName: r'payment_status')
  String? get paymentStatus;

  /// Number of meals consumed
  @BuiltValueField(wireName: r'meals_consumed')
  num? get mealsConsumed;

  /// Payment due date
  @BuiltValueField(wireName: r'due_date')
  String? get dueDate;

  /// Additional notes
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  CreateMessBillDto._();

  factory CreateMessBillDto([void updates(CreateMessBillDtoBuilder b)]) = _$CreateMessBillDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateMessBillDtoBuilder b) => b
      ..amountPaid = 0
      ..mealsConsumed = 0;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateMessBillDto> get serializer => _$CreateMessBillDtoSerializer();
}

class _$CreateMessBillDtoSerializer implements PrimitiveSerializer<CreateMessBillDto> {
  @override
  final Iterable<Type> types = const [CreateMessBillDto, _$CreateMessBillDto];

  @override
  final String wireName = r'CreateMessBillDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateMessBillDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'hostel_allocation_id';
    yield serializers.serialize(
      object.hostelAllocationId,
      specifiedType: const FullType(String),
    );
    yield r'billing_period_start';
    yield serializers.serialize(
      object.billingPeriodStart,
      specifiedType: const FullType(String),
    );
    yield r'billing_period_end';
    yield serializers.serialize(
      object.billingPeriodEnd,
      specifiedType: const FullType(String),
    );
    if (object.mealPlanType != null) {
      yield r'meal_plan_type';
      yield serializers.serialize(
        object.mealPlanType,
        specifiedType: const FullType(String),
      );
    }
    yield r'total_amount';
    yield serializers.serialize(
      object.totalAmount,
      specifiedType: const FullType(num),
    );
    if (object.amountPaid != null) {
      yield r'amount_paid';
      yield serializers.serialize(
        object.amountPaid,
        specifiedType: const FullType(num),
      );
    }
    if (object.paymentStatus != null) {
      yield r'payment_status';
      yield serializers.serialize(
        object.paymentStatus,
        specifiedType: const FullType(String),
      );
    }
    if (object.mealsConsumed != null) {
      yield r'meals_consumed';
      yield serializers.serialize(
        object.mealsConsumed,
        specifiedType: const FullType(num),
      );
    }
    if (object.dueDate != null) {
      yield r'due_date';
      yield serializers.serialize(
        object.dueDate,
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
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateMessBillDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object, specifiedType: specifiedType).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required CreateMessBillDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'hostel_allocation_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.hostelAllocationId = valueDes;
          break;
        case r'billing_period_start':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.billingPeriodStart = valueDes;
          break;
        case r'billing_period_end':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.billingPeriodEnd = valueDes;
          break;
        case r'meal_plan_type':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.mealPlanType = valueDes;
          break;
        case r'total_amount':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.totalAmount = valueDes;
          break;
        case r'amount_paid':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.amountPaid = valueDes;
          break;
        case r'payment_status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.paymentStatus = valueDes;
          break;
        case r'meals_consumed':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.mealsConsumed = valueDes;
          break;
        case r'due_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.dueDate = valueDes;
          break;
        case r'notes':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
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
  CreateMessBillDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateMessBillDtoBuilder();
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

