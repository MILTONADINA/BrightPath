//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'plan_entitlement_draft_dto.g.dart';

/// PlanEntitlementDraftDto
///
/// Properties:
/// * [intentId] - Idempotency key; applied once
/// * [planTier]
/// * [featureKey]
/// * [isEnabled]
/// * [limitValue]
/// * [effectiveAt]
/// * [reason]
@BuiltValue()
abstract class PlanEntitlementDraftDto
    implements Built<PlanEntitlementDraftDto, PlanEntitlementDraftDtoBuilder> {
  /// Idempotency key; applied once
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'plan_tier')
  String get planTier;

  @BuiltValueField(wireName: r'feature_key')
  String get featureKey;

  @BuiltValueField(wireName: r'is_enabled')
  bool get isEnabled;

  @BuiltValueField(wireName: r'limit_value')
  num? get limitValue;

  @BuiltValueField(wireName: r'effective_at')
  DateTime get effectiveAt;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  PlanEntitlementDraftDto._();

  factory PlanEntitlementDraftDto(
          [void updates(PlanEntitlementDraftDtoBuilder b)]) =
      _$PlanEntitlementDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlanEntitlementDraftDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlanEntitlementDraftDto> get serializer =>
      _$PlanEntitlementDraftDtoSerializer();
}

class _$PlanEntitlementDraftDtoSerializer
    implements PrimitiveSerializer<PlanEntitlementDraftDto> {
  @override
  final Iterable<Type> types = const [
    PlanEntitlementDraftDto,
    _$PlanEntitlementDraftDto
  ];

  @override
  final String wireName = r'PlanEntitlementDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlanEntitlementDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'plan_tier';
    yield serializers.serialize(
      object.planTier,
      specifiedType: const FullType(String),
    );
    yield r'feature_key';
    yield serializers.serialize(
      object.featureKey,
      specifiedType: const FullType(String),
    );
    yield r'is_enabled';
    yield serializers.serialize(
      object.isEnabled,
      specifiedType: const FullType(bool),
    );
    if (object.limitValue != null) {
      yield r'limit_value';
      yield serializers.serialize(
        object.limitValue,
        specifiedType: const FullType.nullable(num),
      );
    }
    yield r'effective_at';
    yield serializers.serialize(
      object.effectiveAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PlanEntitlementDraftDto object, {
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
    required PlanEntitlementDraftDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'plan_tier':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.planTier = valueDes;
          break;
        case r'feature_key':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.featureKey = valueDes;
          break;
        case r'is_enabled':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.isEnabled = valueDes;
          break;
        case r'limit_value':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(num),
          ) as num?;
          if (valueDes == null) continue;
          result.limitValue = valueDes;
          break;
        case r'effective_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveAt = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PlanEntitlementDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlanEntitlementDraftDtoBuilder();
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
