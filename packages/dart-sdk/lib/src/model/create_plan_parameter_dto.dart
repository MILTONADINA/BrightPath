//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/plan_parameter_tier_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_plan_parameter_dto.g.dart';

/// CreatePlanParameterDto
///
/// Properties:
/// * [id] - Caller-named record id
/// * [key]
/// * [name]
/// * [unit]
/// * [pricingTiers]
@BuiltValue()
abstract class CreatePlanParameterDto
    implements Built<CreatePlanParameterDto, CreatePlanParameterDtoBuilder> {
  /// Caller-named record id
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'key')
  String get key;

  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'unit')
  String? get unit;

  @BuiltValueField(wireName: r'pricing_tiers')
  BuiltList<PlanParameterTierDto> get pricingTiers;

  CreatePlanParameterDto._();

  factory CreatePlanParameterDto(
          [void updates(CreatePlanParameterDtoBuilder b)]) =
      _$CreatePlanParameterDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreatePlanParameterDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreatePlanParameterDto> get serializer =>
      _$CreatePlanParameterDtoSerializer();
}

class _$CreatePlanParameterDtoSerializer
    implements PrimitiveSerializer<CreatePlanParameterDto> {
  @override
  final Iterable<Type> types = const [
    CreatePlanParameterDto,
    _$CreatePlanParameterDto
  ];

  @override
  final String wireName = r'CreatePlanParameterDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreatePlanParameterDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'key';
    yield serializers.serialize(
      object.key,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    if (object.unit != null) {
      yield r'unit';
      yield serializers.serialize(
        object.unit,
        specifiedType: const FullType(String),
      );
    }
    yield r'pricing_tiers';
    yield serializers.serialize(
      object.pricingTiers,
      specifiedType:
          const FullType(BuiltList, [FullType(PlanParameterTierDto)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreatePlanParameterDto object, {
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
    required CreatePlanParameterDtoBuilder result,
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
        case r'key':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.key = valueDes;
          break;
        case r'name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.name = valueDes;
          break;
        case r'unit':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.unit = valueDes;
          break;
        case r'pricing_tiers':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(PlanParameterTierDto)]),
          ) as BuiltList<PlanParameterTierDto>;
          result.pricingTiers.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreatePlanParameterDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreatePlanParameterDtoBuilder();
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
