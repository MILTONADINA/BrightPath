//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'ict_resolution_evidence_class.g.dart';

class IctResolutionEvidenceClass extends EnumClass {
  @BuiltValueEnumConst(
      wireName: r'RESOLVED_LOCALLY_NO_PROVIDER_EFFECT_EVIDENCED')
  static const IctResolutionEvidenceClass
      RESOLVED_LOCALLY_NO_PROVIDER_EFFECT_EVIDENCED =
      _$RESOLVED_LOCALLY_NO_PROVIDER_EFFECT_EVIDENCED;
  @BuiltValueEnumConst(wireName: r'EVIDENCE_REFERENCED')
  static const IctResolutionEvidenceClass EVIDENCE_REFERENCED =
      _$EVIDENCE_REFERENCED;

  static Serializer<IctResolutionEvidenceClass> get serializer =>
      _$ictResolutionEvidenceClassSerializer;

  const IctResolutionEvidenceClass._(String name) : super(name);

  static BuiltSet<IctResolutionEvidenceClass> get values => _$values;
  static IctResolutionEvidenceClass valueOf(String name) => _$valueOf(name);
}

/// Optionally, enum_class can generate a mixin to go with your enum for use
/// with Angular. It exposes your enum constants as getters. So, if you mix it
/// in to your Dart component class, the values become available to the
/// corresponding Angular template.
///
/// Trigger mixin generation by writing a line like this one next to your enum.
abstract class IctResolutionEvidenceClassMixin = Object
    with _$IctResolutionEvidenceClassMixin;
