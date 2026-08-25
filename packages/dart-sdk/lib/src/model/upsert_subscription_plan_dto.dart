//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/upsert_subscription_plan_dto_features_value.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'upsert_subscription_plan_dto.g.dart';

/// UpsertSubscriptionPlanDto
///
/// Properties:
/// * [id] - Existing plan ID (uuid) — omit to create new
/// * [name] - Plan name
/// * [tier] - Unique plan tier
/// * [monthlyPrice] - Monthly price in USD
/// * [yearlyPrice] - Yearly price in USD
/// * [features] - Authoritative feature grants (true = unlimited, positive integer = capped)
@BuiltValue()
abstract class UpsertSubscriptionPlanDto
    implements
        Built<UpsertSubscriptionPlanDto, UpsertSubscriptionPlanDtoBuilder> {
  /// Existing plan ID (uuid) — omit to create new
  @BuiltValueField(wireName: r'id')
  String? get id;

  /// Plan name
  @BuiltValueField(wireName: r'name')
  String get name;

  /// Unique plan tier
  @BuiltValueField(wireName: r'tier')
  String get tier;

  /// Monthly price in USD
  @BuiltValueField(wireName: r'monthly_price')
  String? get monthlyPrice;

  /// Yearly price in USD
  @BuiltValueField(wireName: r'yearly_price')
  String? get yearlyPrice;

  /// Authoritative feature grants (true = unlimited, positive integer = capped)
  @BuiltValueField(wireName: r'features')
  BuiltMap<String, UpsertSubscriptionPlanDtoFeaturesValue>? get features;

  UpsertSubscriptionPlanDto._();

  factory UpsertSubscriptionPlanDto([
    void updates(UpsertSubscriptionPlanDtoBuilder b),
  ]) = _$UpsertSubscriptionPlanDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpsertSubscriptionPlanDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpsertSubscriptionPlanDto> get serializer =>
      _$UpsertSubscriptionPlanDtoSerializer();
}

class _$UpsertSubscriptionPlanDtoSerializer
    implements PrimitiveSerializer<UpsertSubscriptionPlanDto> {
  @override
  final Iterable<Type> types = const [
    UpsertSubscriptionPlanDto,
    _$UpsertSubscriptionPlanDto,
  ];

  @override
  final String wireName = r'UpsertSubscriptionPlanDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpsertSubscriptionPlanDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.id != null) {
      yield r'id';
      yield serializers.serialize(
        object.id,
        specifiedType: const FullType(String),
      );
    }
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'tier';
    yield serializers.serialize(
      object.tier,
      specifiedType: const FullType(String),
    );
    if (object.monthlyPrice != null) {
      yield r'monthly_price';
      yield serializers.serialize(
        object.monthlyPrice,
        specifiedType: const FullType(String),
      );
    }
    if (object.yearlyPrice != null) {
      yield r'yearly_price';
      yield serializers.serialize(
        object.yearlyPrice,
        specifiedType: const FullType(String),
      );
    }
    if (object.features != null) {
      yield r'features';
      yield serializers.serialize(
        object.features,
        specifiedType: const FullType(BuiltMap, [
          FullType(String),
          FullType(UpsertSubscriptionPlanDtoFeaturesValue),
        ]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpsertSubscriptionPlanDto object, {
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
    required UpsertSubscriptionPlanDtoBuilder result,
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
        case r'tier':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tier = valueDes;
          break;
        case r'monthly_price':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.monthlyPrice = valueDes;
          break;
        case r'yearly_price':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.yearlyPrice = valueDes;
          break;
        case r'features':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType(UpsertSubscriptionPlanDtoFeaturesValue),
                    ]),
                  )
                  as BuiltMap<String, UpsertSubscriptionPlanDtoFeaturesValue>;
          result.features.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpsertSubscriptionPlanDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpsertSubscriptionPlanDtoBuilder();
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
