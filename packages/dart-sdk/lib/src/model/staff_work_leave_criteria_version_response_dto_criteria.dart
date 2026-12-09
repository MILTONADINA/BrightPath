//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';

import 'dart:core';

import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';
import 'package:one_of/one_of.dart';

part 'staff_work_leave_criteria_version_response_dto_criteria.g.dart';

/// Job-related criteria
@BuiltValue()
abstract class StaffWorkLeaveCriteriaVersionResponseDtoCriteria
    implements
        Built<
          StaffWorkLeaveCriteriaVersionResponseDtoCriteria,
          StaffWorkLeaveCriteriaVersionResponseDtoCriteriaBuilder
        > {
  /// One Of [BuiltList<JsonObject>], [JsonObject], [String], [bool], [num]
  OneOf get oneOf;

  StaffWorkLeaveCriteriaVersionResponseDtoCriteria._();

  factory StaffWorkLeaveCriteriaVersionResponseDtoCriteria([
    void updates(StaffWorkLeaveCriteriaVersionResponseDtoCriteriaBuilder b),
  ]) = _$StaffWorkLeaveCriteriaVersionResponseDtoCriteria;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    StaffWorkLeaveCriteriaVersionResponseDtoCriteriaBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StaffWorkLeaveCriteriaVersionResponseDtoCriteria>
  get serializer =>
      _$StaffWorkLeaveCriteriaVersionResponseDtoCriteriaSerializer();
}

class _$StaffWorkLeaveCriteriaVersionResponseDtoCriteriaSerializer
    implements
        PrimitiveSerializer<StaffWorkLeaveCriteriaVersionResponseDtoCriteria> {
  @override
  final Iterable<Type> types = const [
    StaffWorkLeaveCriteriaVersionResponseDtoCriteria,
    _$StaffWorkLeaveCriteriaVersionResponseDtoCriteria,
  ];

  @override
  final String wireName = r'StaffWorkLeaveCriteriaVersionResponseDtoCriteria';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StaffWorkLeaveCriteriaVersionResponseDtoCriteria object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {}

  @override
  Object serialize(
    Serializers serializers,
    StaffWorkLeaveCriteriaVersionResponseDtoCriteria object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final oneOf = object.oneOf;
    return serializers.serialize(
      oneOf.value,
      specifiedType: FullType(oneOf.valueType),
    )!;
  }

  @override
  StaffWorkLeaveCriteriaVersionResponseDtoCriteria deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StaffWorkLeaveCriteriaVersionResponseDtoCriteriaBuilder();
    Object? oneOfDataSrc;
    final targetType = const FullType(OneOf, [
      FullType(JsonObject),
      FullType(BuiltList, [FullType.nullable(JsonObject)]),
      FullType(String),
      FullType(num),
      FullType(bool),
    ]);
    oneOfDataSrc = serialized;
    result.oneOf = serializers.deserialize(
      oneOfDataSrc,
      specifiedType: targetType,
    ) as OneOf;
    return result.build();
  }
}
