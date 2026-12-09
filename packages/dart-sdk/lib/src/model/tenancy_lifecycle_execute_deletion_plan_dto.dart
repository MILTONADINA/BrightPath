//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tenancy_lifecycle_execute_deletion_plan_dto.g.dart';

/// TenancyLifecycleExecuteDeletionPlanDto
///
/// Properties:
/// * [intentId] - Stable client intent id (1-128 chars)
@BuiltValue()
abstract class TenancyLifecycleExecuteDeletionPlanDto
    implements
        Built<
          TenancyLifecycleExecuteDeletionPlanDto,
          TenancyLifecycleExecuteDeletionPlanDtoBuilder
        > {
  /// Stable client intent id (1-128 chars)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  TenancyLifecycleExecuteDeletionPlanDto._();

  factory TenancyLifecycleExecuteDeletionPlanDto([
    void updates(TenancyLifecycleExecuteDeletionPlanDtoBuilder b),
  ]) = _$TenancyLifecycleExecuteDeletionPlanDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TenancyLifecycleExecuteDeletionPlanDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TenancyLifecycleExecuteDeletionPlanDto> get serializer =>
      _$TenancyLifecycleExecuteDeletionPlanDtoSerializer();
}

class _$TenancyLifecycleExecuteDeletionPlanDtoSerializer
    implements PrimitiveSerializer<TenancyLifecycleExecuteDeletionPlanDto> {
  @override
  final Iterable<Type> types = const [
    TenancyLifecycleExecuteDeletionPlanDto,
    _$TenancyLifecycleExecuteDeletionPlanDto,
  ];

  @override
  final String wireName = r'TenancyLifecycleExecuteDeletionPlanDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TenancyLifecycleExecuteDeletionPlanDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TenancyLifecycleExecuteDeletionPlanDto object, {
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
    required TenancyLifecycleExecuteDeletionPlanDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TenancyLifecycleExecuteDeletionPlanDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TenancyLifecycleExecuteDeletionPlanDtoBuilder();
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
