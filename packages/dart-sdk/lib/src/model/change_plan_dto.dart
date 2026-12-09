//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'change_plan_dto.g.dart';

/// ChangePlanDto
///
/// Properties:
/// * [planId] - Target plan id (plan_catalog/plan_definitions)
/// * [billingCycle] - Billing cycle for the new plan
@BuiltValue()
abstract class ChangePlanDto
    implements Built<ChangePlanDto, ChangePlanDtoBuilder> {
  /// Target plan id (plan_catalog/plan_definitions)
  @BuiltValueField(wireName: r'planId')
  String get planId;

  /// Billing cycle for the new plan
  @BuiltValueField(wireName: r'billingCycle')
  ChangePlanDtoBillingCycleEnum? get billingCycle;
  // enum billingCycleEnum {  monthly,  yearly,  };

  ChangePlanDto._();

  factory ChangePlanDto([void updates(ChangePlanDtoBuilder b)]) =
      _$ChangePlanDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ChangePlanDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ChangePlanDto> get serializer =>
      _$ChangePlanDtoSerializer();
}

class _$ChangePlanDtoSerializer implements PrimitiveSerializer<ChangePlanDto> {
  @override
  final Iterable<Type> types = const [ChangePlanDto, _$ChangePlanDto];

  @override
  final String wireName = r'ChangePlanDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ChangePlanDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'planId';
    yield serializers.serialize(
      object.planId,
      specifiedType: const FullType(String),
    );
    if (object.billingCycle != null) {
      yield r'billingCycle';
      yield serializers.serialize(
        object.billingCycle,
        specifiedType: const FullType(ChangePlanDtoBillingCycleEnum),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    ChangePlanDto object, {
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
    required ChangePlanDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'planId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.planId = valueDes;
          break;
        case r'billingCycle':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ChangePlanDtoBillingCycleEnum,
                    ),
                  )
                  as ChangePlanDtoBillingCycleEnum;
          result.billingCycle = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ChangePlanDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ChangePlanDtoBuilder();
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

class ChangePlanDtoBillingCycleEnum extends EnumClass {
  /// Billing cycle for the new plan
  @BuiltValueEnumConst(wireName: r'monthly')
  static const ChangePlanDtoBillingCycleEnum monthly =
      _$changePlanDtoBillingCycleEnum_monthly;

  /// Billing cycle for the new plan
  @BuiltValueEnumConst(wireName: r'yearly')
  static const ChangePlanDtoBillingCycleEnum yearly =
      _$changePlanDtoBillingCycleEnum_yearly;

  static Serializer<ChangePlanDtoBillingCycleEnum> get serializer =>
      _$changePlanDtoBillingCycleEnumSerializer;

  const ChangePlanDtoBillingCycleEnum._(String name) : super(name);

  static BuiltSet<ChangePlanDtoBillingCycleEnum> get values =>
      _$changePlanDtoBillingCycleEnumValues;
  static ChangePlanDtoBillingCycleEnum valueOf(String name) =>
      _$changePlanDtoBillingCycleEnumValueOf(name);
}
