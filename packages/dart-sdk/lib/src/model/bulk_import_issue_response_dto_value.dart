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

part 'bulk_import_issue_response_dto_value.g.dart';

/// BulkImportIssueResponseDtoValue
@BuiltValue()
abstract class BulkImportIssueResponseDtoValue
    implements
        Built<
          BulkImportIssueResponseDtoValue,
          BulkImportIssueResponseDtoValueBuilder
        > {
  /// One Of [BuiltList<JsonObject>], [BuiltMap<String, JsonObject>], [String], [bool], [num]
  OneOf get oneOf;

  BulkImportIssueResponseDtoValue._();

  factory BulkImportIssueResponseDtoValue([
    void updates(BulkImportIssueResponseDtoValueBuilder b),
  ]) = _$BulkImportIssueResponseDtoValue;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BulkImportIssueResponseDtoValueBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BulkImportIssueResponseDtoValue> get serializer =>
      _$BulkImportIssueResponseDtoValueSerializer();
}

class _$BulkImportIssueResponseDtoValueSerializer
    implements PrimitiveSerializer<BulkImportIssueResponseDtoValue> {
  @override
  final Iterable<Type> types = const [
    BulkImportIssueResponseDtoValue,
    _$BulkImportIssueResponseDtoValue,
  ];

  @override
  final String wireName = r'BulkImportIssueResponseDtoValue';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BulkImportIssueResponseDtoValue object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {}

  @override
  Object serialize(
    Serializers serializers,
    BulkImportIssueResponseDtoValue object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final oneOf = object.oneOf;
    return serializers.serialize(
      oneOf.value,
      specifiedType: FullType(oneOf.valueType),
    )!;
  }

  @override
  BulkImportIssueResponseDtoValue deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BulkImportIssueResponseDtoValueBuilder();
    Object? oneOfDataSrc;
    final targetType = const FullType(OneOf, [
      FullType(String),
      FullType(num),
      FullType(bool),
      FullType(BuiltMap, [FullType(String), FullType.nullable(JsonObject)]),
      FullType(BuiltList, [FullType.nullable(JsonObject)]),
    ]);
    oneOfDataSrc = serialized;
    result.oneOf = serializers.deserialize(
      oneOfDataSrc,
      specifiedType: targetType,
    ) as OneOf;
    return result.build();
  }
}
