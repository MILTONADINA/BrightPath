//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'plan_instance_dto.g.dart';

/// PlanInstanceDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [planDefinitionId]
/// * [status]
/// * [billingCycle]
@BuiltValue()
abstract class PlanInstanceDto
    implements Built<PlanInstanceDto, PlanInstanceDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'plan_definition_id')
  String? get planDefinitionId;

  @BuiltValueField(wireName: r'status')
  String? get status;

  @BuiltValueField(wireName: r'billing_cycle')
  String? get billingCycle;

  PlanInstanceDto._();

  factory PlanInstanceDto([void updates(PlanInstanceDtoBuilder b)]) =
      _$PlanInstanceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlanInstanceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlanInstanceDto> get serializer =>
      _$PlanInstanceDtoSerializer();
}

class _$PlanInstanceDtoSerializer
    implements PrimitiveSerializer<PlanInstanceDto> {
  @override
  final Iterable<Type> types = const [PlanInstanceDto, _$PlanInstanceDto];

  @override
  final String wireName = r'PlanInstanceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlanInstanceDto object, {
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
    yield r'plan_definition_id';
    yield object.planDefinitionId == null
        ? null
        : serializers.serialize(
            object.planDefinitionId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'status';
    yield object.status == null
        ? null
        : serializers.serialize(
            object.status,
            specifiedType: const FullType.nullable(String),
          );
    yield r'billing_cycle';
    yield object.billingCycle == null
        ? null
        : serializers.serialize(
            object.billingCycle,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    PlanInstanceDto object, {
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
    required PlanInstanceDtoBuilder result,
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
        case r'tenant_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.tenantId = valueDes;
          break;
        case r'plan_definition_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.planDefinitionId = valueDes;
          break;
        case r'status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.status = valueDes;
          break;
        case r'billing_cycle':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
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
  PlanInstanceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlanInstanceDtoBuilder();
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
