//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/offline_recovery_none_portion.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';
import 'package:one_of/one_of.dart';

part 'offline_recovery_boundary_dto_offline_capable_portion.g.dart';

/// 'none' when the profile has no offline-capable portion, otherwise the admitted operation classes
@BuiltValue()
abstract class OfflineRecoveryBoundaryDtoOfflineCapablePortion
    implements
        Built<
          OfflineRecoveryBoundaryDtoOfflineCapablePortion,
          OfflineRecoveryBoundaryDtoOfflineCapablePortionBuilder
        > {
  /// One Of [BuiltList<String>], [OfflineRecoveryNonePortion]
  OneOf get oneOf;

  OfflineRecoveryBoundaryDtoOfflineCapablePortion._();

  factory OfflineRecoveryBoundaryDtoOfflineCapablePortion([
    void updates(OfflineRecoveryBoundaryDtoOfflineCapablePortionBuilder b),
  ]) = _$OfflineRecoveryBoundaryDtoOfflineCapablePortion;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    OfflineRecoveryBoundaryDtoOfflineCapablePortionBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<OfflineRecoveryBoundaryDtoOfflineCapablePortion>
  get serializer =>
      _$OfflineRecoveryBoundaryDtoOfflineCapablePortionSerializer();
}

class _$OfflineRecoveryBoundaryDtoOfflineCapablePortionSerializer
    implements
        PrimitiveSerializer<OfflineRecoveryBoundaryDtoOfflineCapablePortion> {
  @override
  final Iterable<Type> types = const [
    OfflineRecoveryBoundaryDtoOfflineCapablePortion,
    _$OfflineRecoveryBoundaryDtoOfflineCapablePortion,
  ];

  @override
  final String wireName = r'OfflineRecoveryBoundaryDtoOfflineCapablePortion';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    OfflineRecoveryBoundaryDtoOfflineCapablePortion object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {}

  @override
  Object serialize(
    Serializers serializers,
    OfflineRecoveryBoundaryDtoOfflineCapablePortion object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final oneOf = object.oneOf;
    return serializers.serialize(
      oneOf.value,
      specifiedType: FullType(oneOf.valueType),
    )!;
  }

  @override
  OfflineRecoveryBoundaryDtoOfflineCapablePortion deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = OfflineRecoveryBoundaryDtoOfflineCapablePortionBuilder();
    Object? oneOfDataSrc;
    final targetType = const FullType(OneOf, [
      FullType(OfflineRecoveryNonePortion),
      FullType(BuiltList, [FullType(String)]),
    ]);
    oneOfDataSrc = serialized;
    result.oneOf =
        serializers.deserialize(oneOfDataSrc, specifiedType: targetType)
            as OneOf;
    return result.build();
  }
}
