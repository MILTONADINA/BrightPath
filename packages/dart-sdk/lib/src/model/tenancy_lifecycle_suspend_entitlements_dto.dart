//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tenancy_lifecycle_suspend_entitlements_dto.g.dart';

/// TenancyLifecycleSuspendEntitlementsDto
///
/// Properties:
/// * [entitlementKeys] - Entitlement keys whose mapped operations stop
/// * [mapVersion] - Approved entitlement-operation map version the operator reviewed
/// * [effectiveAt] - Explicit effective time. A past time is recorded as the server commit time (never backdated).
/// * [reason]
/// * [intentId] - Stable client intent id (1-128 chars)
@BuiltValue()
abstract class TenancyLifecycleSuspendEntitlementsDto
    implements
        Built<
          TenancyLifecycleSuspendEntitlementsDto,
          TenancyLifecycleSuspendEntitlementsDtoBuilder
        > {
  /// Entitlement keys whose mapped operations stop
  @BuiltValueField(wireName: r'entitlement_keys')
  BuiltList<String> get entitlementKeys;

  /// Approved entitlement-operation map version the operator reviewed
  @BuiltValueField(wireName: r'map_version')
  num get mapVersion;

  /// Explicit effective time. A past time is recorded as the server commit time (never backdated).
  @BuiltValueField(wireName: r'effective_at')
  DateTime get effectiveAt;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Stable client intent id (1-128 chars)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  TenancyLifecycleSuspendEntitlementsDto._();

  factory TenancyLifecycleSuspendEntitlementsDto([
    void updates(TenancyLifecycleSuspendEntitlementsDtoBuilder b),
  ]) = _$TenancyLifecycleSuspendEntitlementsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TenancyLifecycleSuspendEntitlementsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TenancyLifecycleSuspendEntitlementsDto> get serializer =>
      _$TenancyLifecycleSuspendEntitlementsDtoSerializer();
}

class _$TenancyLifecycleSuspendEntitlementsDtoSerializer
    implements PrimitiveSerializer<TenancyLifecycleSuspendEntitlementsDto> {
  @override
  final Iterable<Type> types = const [
    TenancyLifecycleSuspendEntitlementsDto,
    _$TenancyLifecycleSuspendEntitlementsDto,
  ];

  @override
  final String wireName = r'TenancyLifecycleSuspendEntitlementsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TenancyLifecycleSuspendEntitlementsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'entitlement_keys';
    yield serializers.serialize(
      object.entitlementKeys,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'map_version';
    yield serializers.serialize(
      object.mapVersion,
      specifiedType: const FullType(num),
    );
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
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TenancyLifecycleSuspendEntitlementsDto object, {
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
    required TenancyLifecycleSuspendEntitlementsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'entitlement_keys':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.entitlementKeys.replace(valueDes);
          break;
        case r'map_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.mapVersion = valueDes;
          break;
        case r'effective_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.effectiveAt = valueDes;
          break;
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
  TenancyLifecycleSuspendEntitlementsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TenancyLifecycleSuspendEntitlementsDtoBuilder();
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
