//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transcript_term_year_not_applicable.g.dart';

class TranscriptTermYearNotApplicable extends EnumClass {
  /// The term has no start date (TranscriptMinimizedTermResponseDto.year).
  @BuiltValueEnumConst(wireName: r'N/A')
  static const TranscriptTermYearNotApplicable nSlashA = _$nSlashA;

  static Serializer<TranscriptTermYearNotApplicable> get serializer =>
      _$transcriptTermYearNotApplicableSerializer;

  const TranscriptTermYearNotApplicable._(String name) : super(name);

  static BuiltSet<TranscriptTermYearNotApplicable> get values => _$values;
  static TranscriptTermYearNotApplicable valueOf(String name) =>
      _$valueOf(name);
}

/// Optionally, enum_class can generate a mixin to go with your enum for use
/// with Angular. It exposes your enum constants as getters. So, if you mix it
/// in to your Dart component class, the values become available to the
/// corresponding Angular template.
///
/// Trigger mixin generation by writing a line like this one next to your enum.
abstract class TranscriptTermYearNotApplicableMixin = Object
    with _$TranscriptTermYearNotApplicableMixin;
