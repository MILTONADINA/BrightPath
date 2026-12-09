//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'dart:core';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';
import 'package:one_of/one_of.dart';

part 'upsert_subscription_plan_dto_features_value.g.dart';

/// UpsertSubscriptionPlanDtoFeaturesValue
@BuiltValue()
abstract class UpsertSubscriptionPlanDtoFeaturesValue
    implements
        Built<
          UpsertSubscriptionPlanDtoFeaturesValue,
          UpsertSubscriptionPlanDtoFeaturesValueBuilder
        > {
  /// One Of [bool], [int]
  OneOf get oneOf;

  UpsertSubscriptionPlanDtoFeaturesValue._();

  factory UpsertSubscriptionPlanDtoFeaturesValue([
    void updates(UpsertSubscriptionPlanDtoFeaturesValueBuilder b),
  ]) = _$UpsertSubscriptionPlanDtoFeaturesValue;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpsertSubscriptionPlanDtoFeaturesValueBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpsertSubscriptionPlanDtoFeaturesValue> get serializer =>
      _$UpsertSubscriptionPlanDtoFeaturesValueSerializer();
}

class _$UpsertSubscriptionPlanDtoFeaturesValueSerializer
    implements PrimitiveSerializer<UpsertSubscriptionPlanDtoFeaturesValue> {
  @override
  final Iterable<Type> types = const [
    UpsertSubscriptionPlanDtoFeaturesValue,
    _$UpsertSubscriptionPlanDtoFeaturesValue,
  ];

  @override
  final String wireName = r'UpsertSubscriptionPlanDtoFeaturesValue';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpsertSubscriptionPlanDtoFeaturesValue object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {}

  @override
  Object serialize(
    Serializers serializers,
    UpsertSubscriptionPlanDtoFeaturesValue object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final oneOf = object.oneOf;
    return serializers.serialize(
      oneOf.value,
      specifiedType: FullType(oneOf.valueType),
    )!;
  }

  @override
  UpsertSubscriptionPlanDtoFeaturesValue deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpsertSubscriptionPlanDtoFeaturesValueBuilder();
    Object? oneOfDataSrc;
    final targetType = const FullType(OneOf, [FullType(bool), FullType(int)]);
    oneOfDataSrc = serialized;
    result.oneOf =
        serializers.deserialize(oneOfDataSrc, specifiedType: targetType)
            as OneOf;
    return result.build();
  }
}
