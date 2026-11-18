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

part 'tvet_logbook_attestation_response_dto_signer_authority_snapshot.g.dart';

/// Signer authority at signing
@BuiltValue()
abstract class TvetLogbookAttestationResponseDtoSignerAuthoritySnapshot
    implements
        Built<
          TvetLogbookAttestationResponseDtoSignerAuthoritySnapshot,
          TvetLogbookAttestationResponseDtoSignerAuthoritySnapshotBuilder
        > {
  /// One Of [BuiltList<JsonObject>], [JsonObject], [String], [bool], [num]
  OneOf get oneOf;

  TvetLogbookAttestationResponseDtoSignerAuthoritySnapshot._();

  factory TvetLogbookAttestationResponseDtoSignerAuthoritySnapshot([
    void updates(
      TvetLogbookAttestationResponseDtoSignerAuthoritySnapshotBuilder b,
    ),
  ]) = _$TvetLogbookAttestationResponseDtoSignerAuthoritySnapshot;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    TvetLogbookAttestationResponseDtoSignerAuthoritySnapshotBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetLogbookAttestationResponseDtoSignerAuthoritySnapshot>
  get serializer =>
      _$TvetLogbookAttestationResponseDtoSignerAuthoritySnapshotSerializer();
}

class _$TvetLogbookAttestationResponseDtoSignerAuthoritySnapshotSerializer
    implements
        PrimitiveSerializer<
          TvetLogbookAttestationResponseDtoSignerAuthoritySnapshot
        > {
  @override
  final Iterable<Type> types = const [
    TvetLogbookAttestationResponseDtoSignerAuthoritySnapshot,
    _$TvetLogbookAttestationResponseDtoSignerAuthoritySnapshot,
  ];

  @override
  final String wireName =
      r'TvetLogbookAttestationResponseDtoSignerAuthoritySnapshot';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetLogbookAttestationResponseDtoSignerAuthoritySnapshot object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {}

  @override
  Object serialize(
    Serializers serializers,
    TvetLogbookAttestationResponseDtoSignerAuthoritySnapshot object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final oneOf = object.oneOf;
    return serializers.serialize(
      oneOf.value,
      specifiedType: FullType(oneOf.valueType),
    )!;
  }

  @override
  TvetLogbookAttestationResponseDtoSignerAuthoritySnapshot deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        TvetLogbookAttestationResponseDtoSignerAuthoritySnapshotBuilder();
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
