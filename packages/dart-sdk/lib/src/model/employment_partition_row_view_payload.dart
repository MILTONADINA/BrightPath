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

part 'employment_partition_row_view_payload.g.dart';

/// Decrypted partition payload
@BuiltValue()
abstract class EmploymentPartitionRowViewPayload
    implements
        Built<
          EmploymentPartitionRowViewPayload,
          EmploymentPartitionRowViewPayloadBuilder
        > {
  /// One Of [BuiltList<JsonObject>], [JsonObject], [String], [bool], [num]
  OneOf get oneOf;

  EmploymentPartitionRowViewPayload._();

  factory EmploymentPartitionRowViewPayload([
    void updates(EmploymentPartitionRowViewPayloadBuilder b),
  ]) = _$EmploymentPartitionRowViewPayload;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentPartitionRowViewPayloadBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentPartitionRowViewPayload> get serializer =>
      _$EmploymentPartitionRowViewPayloadSerializer();
}

class _$EmploymentPartitionRowViewPayloadSerializer
    implements PrimitiveSerializer<EmploymentPartitionRowViewPayload> {
  @override
  final Iterable<Type> types = const [
    EmploymentPartitionRowViewPayload,
    _$EmploymentPartitionRowViewPayload,
  ];

  @override
  final String wireName = r'EmploymentPartitionRowViewPayload';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentPartitionRowViewPayload object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {}

  @override
  Object serialize(
    Serializers serializers,
    EmploymentPartitionRowViewPayload object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final oneOf = object.oneOf;
    return serializers.serialize(
      oneOf.value,
      specifiedType: FullType(oneOf.valueType),
    )!;
  }

  @override
  EmploymentPartitionRowViewPayload deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentPartitionRowViewPayloadBuilder();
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
