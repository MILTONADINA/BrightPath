//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tenancy_lifecycle_create_deletion_plan_dto.g.dart';

/// TenancyLifecycleCreateDeletionPlanDto
///
/// Properties:
/// * [reason]
/// * [intentId] - Stable client intent id (1-128 chars)
@BuiltValue()
abstract class TenancyLifecycleCreateDeletionPlanDto
    implements
        Built<
          TenancyLifecycleCreateDeletionPlanDto,
          TenancyLifecycleCreateDeletionPlanDtoBuilder
        > {
  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Stable client intent id (1-128 chars)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  TenancyLifecycleCreateDeletionPlanDto._();

  factory TenancyLifecycleCreateDeletionPlanDto([
    void updates(TenancyLifecycleCreateDeletionPlanDtoBuilder b),
  ]) = _$TenancyLifecycleCreateDeletionPlanDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TenancyLifecycleCreateDeletionPlanDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TenancyLifecycleCreateDeletionPlanDto> get serializer =>
      _$TenancyLifecycleCreateDeletionPlanDtoSerializer();
}

class _$TenancyLifecycleCreateDeletionPlanDtoSerializer
    implements PrimitiveSerializer<TenancyLifecycleCreateDeletionPlanDto> {
  @override
  final Iterable<Type> types = const [
    TenancyLifecycleCreateDeletionPlanDto,
    _$TenancyLifecycleCreateDeletionPlanDto,
  ];

  @override
  final String wireName = r'TenancyLifecycleCreateDeletionPlanDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TenancyLifecycleCreateDeletionPlanDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TenancyLifecycleCreateDeletionPlanDto object, {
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
    required TenancyLifecycleCreateDeletionPlanDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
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
  TenancyLifecycleCreateDeletionPlanDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TenancyLifecycleCreateDeletionPlanDtoBuilder();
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
