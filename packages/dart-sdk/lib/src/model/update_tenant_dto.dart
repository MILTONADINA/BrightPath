//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_tenant_dto.g.dart';

/// UpdateTenantDto
///
/// Properties:
/// * [name] - Tenant name
/// * [domain] - Custom domain
/// * [status] - Status
/// * [subscriptionTier] - Subscription tier
/// * [countryCode] - ISO country code
@BuiltValue()
abstract class UpdateTenantDto
    implements Built<UpdateTenantDto, UpdateTenantDtoBuilder> {
  /// Tenant name
  @BuiltValueField(wireName: r'name')
  String? get name;

  /// Custom domain
  @BuiltValueField(wireName: r'domain')
  String? get domain;

  /// Status
  @BuiltValueField(wireName: r'status')
  UpdateTenantDtoStatusEnum? get status;
  // enum statusEnum {  trial,  active,  suspended,  cancelled,  };

  /// Subscription tier
  @BuiltValueField(wireName: r'subscription_tier')
  UpdateTenantDtoSubscriptionTierEnum? get subscriptionTier;
  // enum subscriptionTierEnum {  trial,  basic,  standard,  premium,  enterprise,  };

  /// ISO country code
  @BuiltValueField(wireName: r'country_code')
  String? get countryCode;

  UpdateTenantDto._();

  factory UpdateTenantDto([void updates(UpdateTenantDtoBuilder b)]) =
      _$UpdateTenantDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateTenantDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateTenantDto> get serializer =>
      _$UpdateTenantDtoSerializer();
}

class _$UpdateTenantDtoSerializer
    implements PrimitiveSerializer<UpdateTenantDto> {
  @override
  final Iterable<Type> types = const [UpdateTenantDto, _$UpdateTenantDto];

  @override
  final String wireName = r'UpdateTenantDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateTenantDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.name != null) {
      yield r'name';
      yield serializers.serialize(
        object.name,
        specifiedType: const FullType(String),
      );
    }
    if (object.domain != null) {
      yield r'domain';
      yield serializers.serialize(
        object.domain,
        specifiedType: const FullType(String),
      );
    }
    if (object.status != null) {
      yield r'status';
      yield serializers.serialize(
        object.status,
        specifiedType: const FullType(UpdateTenantDtoStatusEnum),
      );
    }
    if (object.subscriptionTier != null) {
      yield r'subscription_tier';
      yield serializers.serialize(
        object.subscriptionTier,
        specifiedType: const FullType(UpdateTenantDtoSubscriptionTierEnum),
      );
    }
    if (object.countryCode != null) {
      yield r'country_code';
      yield serializers.serialize(
        object.countryCode,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateTenantDto object, {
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
    required UpdateTenantDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'domain':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.domain = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(UpdateTenantDtoStatusEnum),
                  )
                  as UpdateTenantDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'subscription_tier':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UpdateTenantDtoSubscriptionTierEnum,
                    ),
                  )
                  as UpdateTenantDtoSubscriptionTierEnum;
          result.subscriptionTier = valueDes;
          break;
        case r'country_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.countryCode = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateTenantDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateTenantDtoBuilder();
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

class UpdateTenantDtoStatusEnum extends EnumClass {
  /// Status
  @BuiltValueEnumConst(wireName: r'trial')
  static const UpdateTenantDtoStatusEnum trial =
      _$updateTenantDtoStatusEnum_trial;

  /// Status
  @BuiltValueEnumConst(wireName: r'active')
  static const UpdateTenantDtoStatusEnum active =
      _$updateTenantDtoStatusEnum_active;

  /// Status
  @BuiltValueEnumConst(wireName: r'suspended')
  static const UpdateTenantDtoStatusEnum suspended =
      _$updateTenantDtoStatusEnum_suspended;

  /// Status
  @BuiltValueEnumConst(wireName: r'cancelled')
  static const UpdateTenantDtoStatusEnum cancelled =
      _$updateTenantDtoStatusEnum_cancelled;

  static Serializer<UpdateTenantDtoStatusEnum> get serializer =>
      _$updateTenantDtoStatusEnumSerializer;

  const UpdateTenantDtoStatusEnum._(String name) : super(name);

  static BuiltSet<UpdateTenantDtoStatusEnum> get values =>
      _$updateTenantDtoStatusEnumValues;
  static UpdateTenantDtoStatusEnum valueOf(String name) =>
      _$updateTenantDtoStatusEnumValueOf(name);
}

class UpdateTenantDtoSubscriptionTierEnum extends EnumClass {
  /// Subscription tier
  @BuiltValueEnumConst(wireName: r'trial')
  static const UpdateTenantDtoSubscriptionTierEnum trial =
      _$updateTenantDtoSubscriptionTierEnum_trial;

  /// Subscription tier
  @BuiltValueEnumConst(wireName: r'basic')
  static const UpdateTenantDtoSubscriptionTierEnum basic =
      _$updateTenantDtoSubscriptionTierEnum_basic;

  /// Subscription tier
  @BuiltValueEnumConst(wireName: r'standard')
  static const UpdateTenantDtoSubscriptionTierEnum standard =
      _$updateTenantDtoSubscriptionTierEnum_standard;

  /// Subscription tier
  @BuiltValueEnumConst(wireName: r'premium')
  static const UpdateTenantDtoSubscriptionTierEnum premium =
      _$updateTenantDtoSubscriptionTierEnum_premium;

  /// Subscription tier
  @BuiltValueEnumConst(wireName: r'enterprise')
  static const UpdateTenantDtoSubscriptionTierEnum enterprise =
      _$updateTenantDtoSubscriptionTierEnum_enterprise;

  static Serializer<UpdateTenantDtoSubscriptionTierEnum> get serializer =>
      _$updateTenantDtoSubscriptionTierEnumSerializer;

  const UpdateTenantDtoSubscriptionTierEnum._(String name) : super(name);

  static BuiltSet<UpdateTenantDtoSubscriptionTierEnum> get values =>
      _$updateTenantDtoSubscriptionTierEnumValues;
  static UpdateTenantDtoSubscriptionTierEnum valueOf(String name) =>
      _$updateTenantDtoSubscriptionTierEnumValueOf(name);
}
