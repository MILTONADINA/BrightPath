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

part 'staff_hire_record_response_dto_qualifications.g.dart';

/// Stored qualifications JSON
@BuiltValue()
abstract class StaffHireRecordResponseDtoQualifications
    implements
        Built<
          StaffHireRecordResponseDtoQualifications,
          StaffHireRecordResponseDtoQualificationsBuilder
        > {
  /// One Of [BuiltList<JsonObject>], [JsonObject], [String], [bool], [num]
  OneOf get oneOf;

  StaffHireRecordResponseDtoQualifications._();

  factory StaffHireRecordResponseDtoQualifications([
    void updates(StaffHireRecordResponseDtoQualificationsBuilder b),
  ]) = _$StaffHireRecordResponseDtoQualifications;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StaffHireRecordResponseDtoQualificationsBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StaffHireRecordResponseDtoQualifications> get serializer =>
      _$StaffHireRecordResponseDtoQualificationsSerializer();
}

class _$StaffHireRecordResponseDtoQualificationsSerializer
    implements PrimitiveSerializer<StaffHireRecordResponseDtoQualifications> {
  @override
  final Iterable<Type> types = const [
    StaffHireRecordResponseDtoQualifications,
    _$StaffHireRecordResponseDtoQualifications,
  ];

  @override
  final String wireName = r'StaffHireRecordResponseDtoQualifications';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StaffHireRecordResponseDtoQualifications object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {}

  @override
  Object serialize(
    Serializers serializers,
    StaffHireRecordResponseDtoQualifications object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final oneOf = object.oneOf;
    return serializers.serialize(
      oneOf.value,
      specifiedType: FullType(oneOf.valueType),
    )!;
  }

  @override
  StaffHireRecordResponseDtoQualifications deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StaffHireRecordResponseDtoQualificationsBuilder();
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
