//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/transcript_term_year_not_applicable.dart';

import 'dart:core';

import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';
import 'package:one_of/one_of.dart';

part 'transcript_minimized_term_response_dto_year.g.dart';

/// Start year of the term, or N/A when it has no start date
@BuiltValue()
abstract class TranscriptMinimizedTermResponseDtoYear
    implements
        Built<
          TranscriptMinimizedTermResponseDtoYear,
          TranscriptMinimizedTermResponseDtoYearBuilder
        > {
  /// One Of [TranscriptTermYearNotApplicable], [int]
  OneOf get oneOf;

  TranscriptMinimizedTermResponseDtoYear._();

  factory TranscriptMinimizedTermResponseDtoYear([
    void updates(TranscriptMinimizedTermResponseDtoYearBuilder b),
  ]) = _$TranscriptMinimizedTermResponseDtoYear;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TranscriptMinimizedTermResponseDtoYearBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TranscriptMinimizedTermResponseDtoYear> get serializer =>
      _$TranscriptMinimizedTermResponseDtoYearSerializer();
}

class _$TranscriptMinimizedTermResponseDtoYearSerializer
    implements PrimitiveSerializer<TranscriptMinimizedTermResponseDtoYear> {
  @override
  final Iterable<Type> types = const [
    TranscriptMinimizedTermResponseDtoYear,
    _$TranscriptMinimizedTermResponseDtoYear,
  ];

  @override
  final String wireName = r'TranscriptMinimizedTermResponseDtoYear';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TranscriptMinimizedTermResponseDtoYear object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {}

  @override
  Object serialize(
    Serializers serializers,
    TranscriptMinimizedTermResponseDtoYear object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final oneOf = object.oneOf;
    return serializers.serialize(
      oneOf.value,
      specifiedType: FullType(oneOf.valueType),
    )!;
  }

  @override
  TranscriptMinimizedTermResponseDtoYear deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TranscriptMinimizedTermResponseDtoYearBuilder();
    Object? oneOfDataSrc;
    final targetType = const FullType(OneOf, [
      FullType(int),
      FullType(TranscriptTermYearNotApplicable),
    ]);
    oneOfDataSrc = serialized;
    result.oneOf = serializers.deserialize(
      oneOfDataSrc,
      specifiedType: targetType,
    ) as OneOf;
    return result.build();
  }
}
