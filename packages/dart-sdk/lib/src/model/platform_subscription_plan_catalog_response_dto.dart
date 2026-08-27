//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'platform_subscription_plan_catalog_response_dto.g.dart';

/// PlatformSubscriptionPlanCatalogResponseDto
///
/// Properties:
/// * [id]
/// * [name]
/// * [price] - Exact fixed-decimal money string; never a JSON number
/// * [billingPeriod]
/// * [isActive]
@BuiltValue()
abstract class PlatformSubscriptionPlanCatalogResponseDto
    implements
        Built<
          PlatformSubscriptionPlanCatalogResponseDto,
          PlatformSubscriptionPlanCatalogResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'name')
  String get name;

  /// Exact fixed-decimal money string; never a JSON number
  @BuiltValueField(wireName: r'price')
  String get price;

  @BuiltValueField(wireName: r'billing_period')
  String get billingPeriod;

  @BuiltValueField(wireName: r'is_active')
  bool get isActive;

  PlatformSubscriptionPlanCatalogResponseDto._();

  factory PlatformSubscriptionPlanCatalogResponseDto([
    void updates(PlatformSubscriptionPlanCatalogResponseDtoBuilder b),
  ]) = _$PlatformSubscriptionPlanCatalogResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlatformSubscriptionPlanCatalogResponseDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlatformSubscriptionPlanCatalogResponseDto>
  get serializer => _$PlatformSubscriptionPlanCatalogResponseDtoSerializer();
}

class _$PlatformSubscriptionPlanCatalogResponseDtoSerializer
    implements PrimitiveSerializer<PlatformSubscriptionPlanCatalogResponseDto> {
  @override
  final Iterable<Type> types = const [
    PlatformSubscriptionPlanCatalogResponseDto,
    _$PlatformSubscriptionPlanCatalogResponseDto,
  ];

  @override
  final String wireName = r'PlatformSubscriptionPlanCatalogResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlatformSubscriptionPlanCatalogResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'price';
    yield serializers.serialize(
      object.price,
      specifiedType: const FullType(String),
    );
    yield r'billing_period';
    yield serializers.serialize(
      object.billingPeriod,
      specifiedType: const FullType(String),
    );
    yield r'is_active';
    yield serializers.serialize(
      object.isActive,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PlatformSubscriptionPlanCatalogResponseDto object, {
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
    required PlatformSubscriptionPlanCatalogResponseDtoBuilder result,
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
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'price':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.price = valueDes;
          break;
        case r'billing_period':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.billingPeriod = valueDes;
          break;
        case r'is_active':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isActive = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PlatformSubscriptionPlanCatalogResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlatformSubscriptionPlanCatalogResponseDtoBuilder();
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
