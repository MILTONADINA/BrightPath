//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tenancy_lifecycle_suspension_response_dto.g.dart';

/// TenancyLifecycleSuspensionResponseDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [subscriptionId]
/// * [state]
/// * [entitlementKeys]
/// * [mappedOperations]
/// * [mapVersion]
/// * [effectiveAt]
/// * [reason]
/// * [suspendedBy]
/// * [liftEffectiveAt]
/// * [liftReason]
/// * [liftedBy]
/// * [version]
/// * [createdAt]
@BuiltValue()
abstract class TenancyLifecycleSuspensionResponseDto
    implements
        Built<
          TenancyLifecycleSuspensionResponseDto,
          TenancyLifecycleSuspensionResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'subscription_id')
  String get subscriptionId;

  @BuiltValueField(wireName: r'state')
  TenancyLifecycleSuspensionResponseDtoStateEnum get state;
  // enum stateEnum {  in_force,  lifted,  cancelled,  };

  @BuiltValueField(wireName: r'entitlement_keys')
  BuiltList<String> get entitlementKeys;

  @BuiltValueField(wireName: r'mapped_operations')
  BuiltList<String> get mappedOperations;

  @BuiltValueField(wireName: r'map_version')
  num get mapVersion;

  @BuiltValueField(wireName: r'effective_at')
  DateTime get effectiveAt;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'suspended_by')
  String get suspendedBy;

  @BuiltValueField(wireName: r'lift_effective_at')
  DateTime? get liftEffectiveAt;

  @BuiltValueField(wireName: r'lift_reason')
  String? get liftReason;

  @BuiltValueField(wireName: r'lifted_by')
  String? get liftedBy;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  TenancyLifecycleSuspensionResponseDto._();

  factory TenancyLifecycleSuspensionResponseDto([
    void updates(TenancyLifecycleSuspensionResponseDtoBuilder b),
  ]) = _$TenancyLifecycleSuspensionResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TenancyLifecycleSuspensionResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TenancyLifecycleSuspensionResponseDto> get serializer =>
      _$TenancyLifecycleSuspensionResponseDtoSerializer();
}

class _$TenancyLifecycleSuspensionResponseDtoSerializer
    implements PrimitiveSerializer<TenancyLifecycleSuspensionResponseDto> {
  @override
  final Iterable<Type> types = const [
    TenancyLifecycleSuspensionResponseDto,
    _$TenancyLifecycleSuspensionResponseDto,
  ];

  @override
  final String wireName = r'TenancyLifecycleSuspensionResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TenancyLifecycleSuspensionResponseDto object, {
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
    yield r'subscription_id';
    yield serializers.serialize(
      object.subscriptionId,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        TenancyLifecycleSuspensionResponseDtoStateEnum,
      ),
    );
    yield r'entitlement_keys';
    yield serializers.serialize(
      object.entitlementKeys,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'mapped_operations';
    yield serializers.serialize(
      object.mappedOperations,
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
    yield r'suspended_by';
    yield serializers.serialize(
      object.suspendedBy,
      specifiedType: const FullType(String),
    );
    if (object.liftEffectiveAt != null) {
      yield r'lift_effective_at';
      yield serializers.serialize(
        object.liftEffectiveAt,
        specifiedType: const FullType.nullable(DateTime),
      );
    }
    if (object.liftReason != null) {
      yield r'lift_reason';
      yield serializers.serialize(
        object.liftReason,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.liftedBy != null) {
      yield r'lifted_by';
      yield serializers.serialize(
        object.liftedBy,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TenancyLifecycleSuspensionResponseDto object, {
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
    required TenancyLifecycleSuspensionResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'subscription_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.subscriptionId = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TenancyLifecycleSuspensionResponseDtoStateEnum,
                    ),
                  )
                  as TenancyLifecycleSuspensionResponseDtoStateEnum;
          result.state = valueDes;
          break;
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
        case r'mapped_operations':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.mappedOperations.replace(valueDes);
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
        case r'suspended_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.suspendedBy = valueDes;
          break;
        case r'lift_effective_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.liftEffectiveAt = valueDes;
          break;
        case r'lift_reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.liftReason = valueDes;
          break;
        case r'lifted_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.liftedBy = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TenancyLifecycleSuspensionResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TenancyLifecycleSuspensionResponseDtoBuilder();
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

class TenancyLifecycleSuspensionResponseDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'in_force')
  static const TenancyLifecycleSuspensionResponseDtoStateEnum inForce =
      _$tenancyLifecycleSuspensionResponseDtoStateEnum_inForce;
  @BuiltValueEnumConst(wireName: r'lifted')
  static const TenancyLifecycleSuspensionResponseDtoStateEnum lifted =
      _$tenancyLifecycleSuspensionResponseDtoStateEnum_lifted;
  @BuiltValueEnumConst(wireName: r'cancelled')
  static const TenancyLifecycleSuspensionResponseDtoStateEnum cancelled =
      _$tenancyLifecycleSuspensionResponseDtoStateEnum_cancelled;

  static Serializer<TenancyLifecycleSuspensionResponseDtoStateEnum>
  get serializer => _$tenancyLifecycleSuspensionResponseDtoStateEnumSerializer;

  const TenancyLifecycleSuspensionResponseDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<TenancyLifecycleSuspensionResponseDtoStateEnum> get values =>
      _$tenancyLifecycleSuspensionResponseDtoStateEnumValues;
  static TenancyLifecycleSuspensionResponseDtoStateEnum valueOf(String name) =>
      _$tenancyLifecycleSuspensionResponseDtoStateEnumValueOf(name);
}
