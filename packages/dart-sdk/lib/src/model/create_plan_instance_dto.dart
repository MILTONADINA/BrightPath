//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_plan_instance_dto.g.dart';

/// CreatePlanInstanceDto
///
/// Properties:
/// * [id] - Caller-named record id
/// * [planDefinitionId]
/// * [billingCycle]
@BuiltValue()
abstract class CreatePlanInstanceDto
    implements Built<CreatePlanInstanceDto, CreatePlanInstanceDtoBuilder> {
  /// Caller-named record id
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'plan_definition_id')
  String get planDefinitionId;

  @BuiltValueField(wireName: r'billing_cycle')
  CreatePlanInstanceDtoBillingCycleEnum get billingCycle;
  // enum billingCycleEnum {  monthly,  yearly,  };

  CreatePlanInstanceDto._();

  factory CreatePlanInstanceDto(
      [void updates(CreatePlanInstanceDtoBuilder b)]) = _$CreatePlanInstanceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreatePlanInstanceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreatePlanInstanceDto> get serializer =>
      _$CreatePlanInstanceDtoSerializer();
}

class _$CreatePlanInstanceDtoSerializer
    implements PrimitiveSerializer<CreatePlanInstanceDto> {
  @override
  final Iterable<Type> types = const [
    CreatePlanInstanceDto,
    _$CreatePlanInstanceDto
  ];

  @override
  final String wireName = r'CreatePlanInstanceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreatePlanInstanceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'plan_definition_id';
    yield serializers.serialize(
      object.planDefinitionId,
      specifiedType: const FullType(String),
    );
    yield r'billing_cycle';
    yield serializers.serialize(
      object.billingCycle,
      specifiedType: const FullType(CreatePlanInstanceDtoBillingCycleEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreatePlanInstanceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required CreatePlanInstanceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'plan_definition_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.planDefinitionId = valueDes;
          break;
        case r'billing_cycle':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(CreatePlanInstanceDtoBillingCycleEnum),
          ) as CreatePlanInstanceDtoBillingCycleEnum;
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
  CreatePlanInstanceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreatePlanInstanceDtoBuilder();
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

class CreatePlanInstanceDtoBillingCycleEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'monthly')
  static const CreatePlanInstanceDtoBillingCycleEnum monthly =
      _$createPlanInstanceDtoBillingCycleEnum_monthly;
  @BuiltValueEnumConst(wireName: r'yearly')
  static const CreatePlanInstanceDtoBillingCycleEnum yearly =
      _$createPlanInstanceDtoBillingCycleEnum_yearly;

  static Serializer<CreatePlanInstanceDtoBillingCycleEnum> get serializer =>
      _$createPlanInstanceDtoBillingCycleEnumSerializer;

  const CreatePlanInstanceDtoBillingCycleEnum._(String name) : super(name);

  static BuiltSet<CreatePlanInstanceDtoBillingCycleEnum> get values =>
      _$createPlanInstanceDtoBillingCycleEnumValues;
  static CreatePlanInstanceDtoBillingCycleEnum valueOf(String name) =>
      _$createPlanInstanceDtoBillingCycleEnumValueOf(name);
}
