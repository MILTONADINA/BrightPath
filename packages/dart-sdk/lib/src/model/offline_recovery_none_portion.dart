//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'offline_recovery_none_portion.g.dart';

class OfflineRecoveryNonePortion extends EnumClass {
  /// The profile has no offline-capable portion (OfflineRecoveryBoundaryDto.offline_capable_portion).
  @BuiltValueEnumConst(wireName: r'none')
  static const OfflineRecoveryNonePortion none = _$none;

  static Serializer<OfflineRecoveryNonePortion> get serializer =>
      _$offlineRecoveryNonePortionSerializer;

  const OfflineRecoveryNonePortion._(String name) : super(name);

  static BuiltSet<OfflineRecoveryNonePortion> get values => _$values;
  static OfflineRecoveryNonePortion valueOf(String name) => _$valueOf(name);
}

/// Optionally, enum_class can generate a mixin to go with your enum for use
/// with Angular. It exposes your enum constants as getters. So, if you mix it
/// in to your Dart component class, the values become available to the
/// corresponding Angular template.
///
/// Trigger mixin generation by writing a line like this one next to your enum.
abstract class OfflineRecoveryNonePortionMixin = Object
    with _$OfflineRecoveryNonePortionMixin;
