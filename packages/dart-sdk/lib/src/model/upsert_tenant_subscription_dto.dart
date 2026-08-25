//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'upsert_tenant_subscription_dto.g.dart';

/// UpsertTenantSubscriptionDto
///
/// Properties:
/// * [planId] - Subscription plan ID
/// * [status] - Subscription status
@BuiltValue()
abstract class UpsertTenantSubscriptionDto
    implements
        Built<UpsertTenantSubscriptionDto, UpsertTenantSubscriptionDtoBuilder> {
  /// Subscription plan ID
  @BuiltValueField(wireName: r'plan_id')
  String get planId;

  /// Subscription status
  @BuiltValueField(wireName: r'status')
  UpsertTenantSubscriptionDtoStatusEnum? get status;
  // enum statusEnum {  active,  trial,  trialing,  past_due,  suspended,  cancelled,  expired,  };

  UpsertTenantSubscriptionDto._();

  factory UpsertTenantSubscriptionDto([
    void updates(UpsertTenantSubscriptionDtoBuilder b),
  ]) = _$UpsertTenantSubscriptionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpsertTenantSubscriptionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpsertTenantSubscriptionDto> get serializer =>
      _$UpsertTenantSubscriptionDtoSerializer();
}

class _$UpsertTenantSubscriptionDtoSerializer
    implements PrimitiveSerializer<UpsertTenantSubscriptionDto> {
  @override
  final Iterable<Type> types = const [
    UpsertTenantSubscriptionDto,
    _$UpsertTenantSubscriptionDto,
  ];

  @override
  final String wireName = r'UpsertTenantSubscriptionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpsertTenantSubscriptionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'plan_id';
    yield serializers.serialize(
      object.planId,
      specifiedType: const FullType(String),
    );
    if (object.status != null) {
      yield r'status';
      yield serializers.serialize(
        object.status,
        specifiedType: const FullType(UpsertTenantSubscriptionDtoStatusEnum),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpsertTenantSubscriptionDto object, {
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
    required UpsertTenantSubscriptionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'plan_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.planId = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UpsertTenantSubscriptionDtoStatusEnum,
                    ),
                  )
                  as UpsertTenantSubscriptionDtoStatusEnum;
          result.status = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpsertTenantSubscriptionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpsertTenantSubscriptionDtoBuilder();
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

class UpsertTenantSubscriptionDtoStatusEnum extends EnumClass {
  /// Subscription status
  @BuiltValueEnumConst(wireName: r'active')
  static const UpsertTenantSubscriptionDtoStatusEnum active =
      _$upsertTenantSubscriptionDtoStatusEnum_active;

  /// Subscription status
  @BuiltValueEnumConst(wireName: r'trial')
  static const UpsertTenantSubscriptionDtoStatusEnum trial =
      _$upsertTenantSubscriptionDtoStatusEnum_trial;

  /// Subscription status
  @BuiltValueEnumConst(wireName: r'trialing')
  static const UpsertTenantSubscriptionDtoStatusEnum trialing =
      _$upsertTenantSubscriptionDtoStatusEnum_trialing;

  /// Subscription status
  @BuiltValueEnumConst(wireName: r'past_due')
  static const UpsertTenantSubscriptionDtoStatusEnum pastDue =
      _$upsertTenantSubscriptionDtoStatusEnum_pastDue;

  /// Subscription status
  @BuiltValueEnumConst(wireName: r'suspended')
  static const UpsertTenantSubscriptionDtoStatusEnum suspended =
      _$upsertTenantSubscriptionDtoStatusEnum_suspended;

  /// Subscription status
  @BuiltValueEnumConst(wireName: r'cancelled')
  static const UpsertTenantSubscriptionDtoStatusEnum cancelled =
      _$upsertTenantSubscriptionDtoStatusEnum_cancelled;

  /// Subscription status
  @BuiltValueEnumConst(wireName: r'expired')
  static const UpsertTenantSubscriptionDtoStatusEnum expired =
      _$upsertTenantSubscriptionDtoStatusEnum_expired;

  static Serializer<UpsertTenantSubscriptionDtoStatusEnum> get serializer =>
      _$upsertTenantSubscriptionDtoStatusEnumSerializer;

  const UpsertTenantSubscriptionDtoStatusEnum._(String name) : super(name);

  static BuiltSet<UpsertTenantSubscriptionDtoStatusEnum> get values =>
      _$upsertTenantSubscriptionDtoStatusEnumValues;
  static UpsertTenantSubscriptionDtoStatusEnum valueOf(String name) =>
      _$upsertTenantSubscriptionDtoStatusEnumValueOf(name);
}
