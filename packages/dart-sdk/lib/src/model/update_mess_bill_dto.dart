//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_mess_bill_dto.g.dart';

/// UpdateMessBillDto
///
/// Properties:
/// * [mealPlanType] - Meal plan type
/// * [totalAmount] - Total bill amount
/// * [amountPaid] - Amount already paid
/// * [paymentStatus] - Payment status
/// * [mealsConsumed] - Number of meals consumed
/// * [dueDate] - Payment due date
/// * [notes] - Additional notes
@BuiltValue()
abstract class UpdateMessBillDto implements Built<UpdateMessBillDto, UpdateMessBillDtoBuilder> {
  /// Meal plan type
  @BuiltValueField(wireName: r'meal_plan_type')
  String? get mealPlanType;

  /// Total bill amount
  @BuiltValueField(wireName: r'total_amount')
  num? get totalAmount;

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

  UpdateMessBillDto._();

  factory UpdateMessBillDto([void updates(UpdateMessBillDtoBuilder b)]) = _$UpdateMessBillDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateMessBillDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateMessBillDto> get serializer => _$UpdateMessBillDtoSerializer();
}

class _$UpdateMessBillDtoSerializer implements PrimitiveSerializer<UpdateMessBillDto> {
  @override
  final Iterable<Type> types = const [UpdateMessBillDto, _$UpdateMessBillDto];

  @override
  final String wireName = r'UpdateMessBillDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateMessBillDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.mealPlanType != null) {
      yield r'meal_plan_type';
      yield serializers.serialize(
        object.mealPlanType,
        specifiedType: const FullType(String),
      );
    }
    if (object.totalAmount != null) {
      yield r'total_amount';
      yield serializers.serialize(
        object.totalAmount,
        specifiedType: const FullType(num),
      );
    }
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
    UpdateMessBillDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object, specifiedType: specifiedType).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required UpdateMessBillDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
  UpdateMessBillDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateMessBillDtoBuilder();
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

