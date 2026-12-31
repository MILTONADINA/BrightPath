//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_plan_pricing_rule_dto.g.dart';

/// CreatePlanPricingRuleDto
///
/// Properties:
/// * [id] - Caller-named record id
/// * [ruleType]
/// * [config]
@BuiltValue()
abstract class CreatePlanPricingRuleDto
    implements
        Built<CreatePlanPricingRuleDto, CreatePlanPricingRuleDtoBuilder> {
  /// Caller-named record id
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'rule_type')
  CreatePlanPricingRuleDtoRuleTypeEnum get ruleType;
  // enum ruleTypeEnum {  institution_multiplier,  multi_school,  annual_prepay,  };

  @BuiltValueField(wireName: r'config')
  BuiltMap<String, JsonObject?> get config;

  CreatePlanPricingRuleDto._();

  factory CreatePlanPricingRuleDto(
          [void updates(CreatePlanPricingRuleDtoBuilder b)]) =
      _$CreatePlanPricingRuleDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreatePlanPricingRuleDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreatePlanPricingRuleDto> get serializer =>
      _$CreatePlanPricingRuleDtoSerializer();
}

class _$CreatePlanPricingRuleDtoSerializer
    implements PrimitiveSerializer<CreatePlanPricingRuleDto> {
  @override
  final Iterable<Type> types = const [
    CreatePlanPricingRuleDto,
    _$CreatePlanPricingRuleDto
  ];

  @override
  final String wireName = r'CreatePlanPricingRuleDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreatePlanPricingRuleDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'rule_type';
    yield serializers.serialize(
      object.ruleType,
      specifiedType: const FullType(CreatePlanPricingRuleDtoRuleTypeEnum),
    );
    yield r'config';
    yield serializers.serialize(
      object.config,
      specifiedType: const FullType(
          BuiltMap, [FullType(String), FullType.nullable(JsonObject)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreatePlanPricingRuleDto object, {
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
    required CreatePlanPricingRuleDtoBuilder result,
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
        case r'rule_type':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(CreatePlanPricingRuleDtoRuleTypeEnum),
          ) as CreatePlanPricingRuleDtoRuleTypeEnum;
          result.ruleType = valueDes;
          break;
        case r'config':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltMap, [FullType(String), FullType.nullable(JsonObject)]),
          ) as BuiltMap<String, JsonObject?>;
          result.config.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreatePlanPricingRuleDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreatePlanPricingRuleDtoBuilder();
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

class CreatePlanPricingRuleDtoRuleTypeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'institution_multiplier')
  static const CreatePlanPricingRuleDtoRuleTypeEnum institutionMultiplier =
      _$createPlanPricingRuleDtoRuleTypeEnum_institutionMultiplier;
  @BuiltValueEnumConst(wireName: r'multi_school')
  static const CreatePlanPricingRuleDtoRuleTypeEnum multiSchool =
      _$createPlanPricingRuleDtoRuleTypeEnum_multiSchool;
  @BuiltValueEnumConst(wireName: r'annual_prepay')
  static const CreatePlanPricingRuleDtoRuleTypeEnum annualPrepay =
      _$createPlanPricingRuleDtoRuleTypeEnum_annualPrepay;

  static Serializer<CreatePlanPricingRuleDtoRuleTypeEnum> get serializer =>
      _$createPlanPricingRuleDtoRuleTypeEnumSerializer;

  const CreatePlanPricingRuleDtoRuleTypeEnum._(String name) : super(name);

  static BuiltSet<CreatePlanPricingRuleDtoRuleTypeEnum> get values =>
      _$createPlanPricingRuleDtoRuleTypeEnumValues;
  static CreatePlanPricingRuleDtoRuleTypeEnum valueOf(String name) =>
      _$createPlanPricingRuleDtoRuleTypeEnumValueOf(name);
}
