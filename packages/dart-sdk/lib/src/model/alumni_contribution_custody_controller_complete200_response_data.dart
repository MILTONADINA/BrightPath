//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/alumni_contribution_in_kind_complete_response_dto.dart';
import 'package:brightpath_api/src/model/alumni_contribution_engagement_transition_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';
import 'package:one_of/one_of.dart';

part 'alumni_contribution_custody_controller_complete200_response_data.g.dart';

/// AlumniContributionCustodyControllerComplete200ResponseData
///
/// Properties:
/// * [id]
/// * [completionId]
/// * [state]
/// * [acceptanceVersion]
/// * [custodyOutcome]
/// * [family]
/// * [transitionVersion] - Append-only transition version
/// * [scheduledAt]
/// * [completionEvidenceRef]
/// * [settled]
/// * [custody]
/// * [monetaryAmount]
@BuiltValue()
abstract class AlumniContributionCustodyControllerComplete200ResponseData
    implements
        Built<AlumniContributionCustodyControllerComplete200ResponseData,
            AlumniContributionCustodyControllerComplete200ResponseDataBuilder> {
  /// One Of [AlumniContributionEngagementTransitionResponseDto], [AlumniContributionInKindCompleteResponseDto]
  OneOf get oneOf;

  AlumniContributionCustodyControllerComplete200ResponseData._();

  factory AlumniContributionCustodyControllerComplete200ResponseData(
          [void updates(
              AlumniContributionCustodyControllerComplete200ResponseDataBuilder
                  b)]) =
      _$AlumniContributionCustodyControllerComplete200ResponseData;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
          AlumniContributionCustodyControllerComplete200ResponseDataBuilder
              b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniContributionCustodyControllerComplete200ResponseData>
      get serializer =>
          _$AlumniContributionCustodyControllerComplete200ResponseDataSerializer();
}

class _$AlumniContributionCustodyControllerComplete200ResponseDataSerializer
    implements
        PrimitiveSerializer<
            AlumniContributionCustodyControllerComplete200ResponseData> {
  @override
  final Iterable<Type> types = const [
    AlumniContributionCustodyControllerComplete200ResponseData,
    _$AlumniContributionCustodyControllerComplete200ResponseData
  ];

  @override
  final String wireName =
      r'AlumniContributionCustodyControllerComplete200ResponseData';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniContributionCustodyControllerComplete200ResponseData object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {}

  @override
  Object serialize(
    Serializers serializers,
    AlumniContributionCustodyControllerComplete200ResponseData object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final oneOf = object.oneOf;
    return serializers.serialize(oneOf.value,
        specifiedType: FullType(oneOf.valueType))!;
  }

  @override
  AlumniContributionCustodyControllerComplete200ResponseData deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        AlumniContributionCustodyControllerComplete200ResponseDataBuilder();
    Object? oneOfDataSrc;
    final targetType = const FullType(OneOf, [
      FullType(AlumniContributionInKindCompleteResponseDto),
      FullType(AlumniContributionEngagementTransitionResponseDto),
    ]);
    oneOfDataSrc = serialized;
    result.oneOf = serializers.deserialize(oneOfDataSrc,
        specifiedType: targetType) as OneOf;
    return result.build();
  }
}

class AlumniContributionCustodyControllerComplete200ResponseDataStateEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SCHEDULED')
  static const AlumniContributionCustodyControllerComplete200ResponseDataStateEnum
      SCHEDULED =
      _$alumniContributionCustodyControllerComplete200ResponseDataStateEnum_SCHEDULED;
  @BuiltValueEnumConst(wireName: r'COMPLETED_EVIDENCED')
  static const AlumniContributionCustodyControllerComplete200ResponseDataStateEnum
      COMPLETED_EVIDENCED =
      _$alumniContributionCustodyControllerComplete200ResponseDataStateEnum_COMPLETED_EVIDENCED;

  static Serializer<
          AlumniContributionCustodyControllerComplete200ResponseDataStateEnum>
      get serializer =>
          _$alumniContributionCustodyControllerComplete200ResponseDataStateEnumSerializer;

  const AlumniContributionCustodyControllerComplete200ResponseDataStateEnum._(
      String name)
      : super(name);

  static BuiltSet<
          AlumniContributionCustodyControllerComplete200ResponseDataStateEnum>
      get values =>
          _$alumniContributionCustodyControllerComplete200ResponseDataStateEnumValues;
  static AlumniContributionCustodyControllerComplete200ResponseDataStateEnum
      valueOf(String name) =>
          _$alumniContributionCustodyControllerComplete200ResponseDataStateEnumValueOf(
              name);
}

class AlumniContributionCustodyControllerComplete200ResponseDataCustodyOutcomeEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'received')
  static const AlumniContributionCustodyControllerComplete200ResponseDataCustodyOutcomeEnum
      received =
      _$alumniContributionCustodyControllerComplete200ResponseDataCustodyOutcomeEnum_received;
  @BuiltValueEnumConst(wireName: r'partially_received')
  static const AlumniContributionCustodyControllerComplete200ResponseDataCustodyOutcomeEnum
      partiallyReceived =
      _$alumniContributionCustodyControllerComplete200ResponseDataCustodyOutcomeEnum_partiallyReceived;

  static Serializer<
          AlumniContributionCustodyControllerComplete200ResponseDataCustodyOutcomeEnum>
      get serializer =>
          _$alumniContributionCustodyControllerComplete200ResponseDataCustodyOutcomeEnumSerializer;

  const AlumniContributionCustodyControllerComplete200ResponseDataCustodyOutcomeEnum._(
      String name)
      : super(name);

  static BuiltSet<
          AlumniContributionCustodyControllerComplete200ResponseDataCustodyOutcomeEnum>
      get values =>
          _$alumniContributionCustodyControllerComplete200ResponseDataCustodyOutcomeEnumValues;
  static AlumniContributionCustodyControllerComplete200ResponseDataCustodyOutcomeEnum
      valueOf(String name) =>
          _$alumniContributionCustodyControllerComplete200ResponseDataCustodyOutcomeEnumValueOf(
              name);
}

class AlumniContributionCustodyControllerComplete200ResponseDataFamilyEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'engagement')
  static const AlumniContributionCustodyControllerComplete200ResponseDataFamilyEnum
      engagement =
      _$alumniContributionCustodyControllerComplete200ResponseDataFamilyEnum_engagement;

  static Serializer<
          AlumniContributionCustodyControllerComplete200ResponseDataFamilyEnum>
      get serializer =>
          _$alumniContributionCustodyControllerComplete200ResponseDataFamilyEnumSerializer;

  const AlumniContributionCustodyControllerComplete200ResponseDataFamilyEnum._(
      String name)
      : super(name);

  static BuiltSet<
          AlumniContributionCustodyControllerComplete200ResponseDataFamilyEnum>
      get values =>
          _$alumniContributionCustodyControllerComplete200ResponseDataFamilyEnumValues;
  static AlumniContributionCustodyControllerComplete200ResponseDataFamilyEnum
      valueOf(String name) =>
          _$alumniContributionCustodyControllerComplete200ResponseDataFamilyEnumValueOf(
              name);
}

class AlumniContributionCustodyControllerComplete200ResponseDataMonetaryAmountEnum
    extends EnumClass {
  static Serializer<
          AlumniContributionCustodyControllerComplete200ResponseDataMonetaryAmountEnum>
      get serializer =>
          _$alumniContributionCustodyControllerComplete200ResponseDataMonetaryAmountEnumSerializer;

  const AlumniContributionCustodyControllerComplete200ResponseDataMonetaryAmountEnum._(
      String name)
      : super(name);

  static BuiltSet<
          AlumniContributionCustodyControllerComplete200ResponseDataMonetaryAmountEnum>
      get values =>
          _$alumniContributionCustodyControllerComplete200ResponseDataMonetaryAmountEnumValues;
  static AlumniContributionCustodyControllerComplete200ResponseDataMonetaryAmountEnum
      valueOf(String name) =>
          _$alumniContributionCustodyControllerComplete200ResponseDataMonetaryAmountEnumValueOf(
              name);
}
