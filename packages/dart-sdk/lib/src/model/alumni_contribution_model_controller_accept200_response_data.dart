//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/alumni_contribution_engagement_transition_response_dto.dart';
import 'package:brightpath_api/src/model/alumni_contribution_in_kind_accept_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';
import 'package:one_of/one_of.dart';

part 'alumni_contribution_model_controller_accept200_response_data.g.dart';

/// AlumniContributionModelControllerAccept200ResponseData
///
/// Properties:
/// * [id]
/// * [acceptanceId]
/// * [acceptanceVersion]
/// * [state]
/// * [custodyOutcome]
/// * [monetaryAmount]
/// * [family]
/// * [transitionVersion] - Append-only transition version
/// * [scheduledAt]
/// * [completionEvidenceRef]
/// * [settled]
/// * [custody]
@BuiltValue()
abstract class AlumniContributionModelControllerAccept200ResponseData
    implements
        Built<AlumniContributionModelControllerAccept200ResponseData,
            AlumniContributionModelControllerAccept200ResponseDataBuilder> {
  /// One Of [AlumniContributionEngagementTransitionResponseDto], [AlumniContributionInKindAcceptResponseDto]
  OneOf get oneOf;

  AlumniContributionModelControllerAccept200ResponseData._();

  factory AlumniContributionModelControllerAccept200ResponseData(
      [void updates(
          AlumniContributionModelControllerAccept200ResponseDataBuilder
              b)]) = _$AlumniContributionModelControllerAccept200ResponseData;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
          AlumniContributionModelControllerAccept200ResponseDataBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniContributionModelControllerAccept200ResponseData>
      get serializer =>
          _$AlumniContributionModelControllerAccept200ResponseDataSerializer();
}

class _$AlumniContributionModelControllerAccept200ResponseDataSerializer
    implements
        PrimitiveSerializer<
            AlumniContributionModelControllerAccept200ResponseData> {
  @override
  final Iterable<Type> types = const [
    AlumniContributionModelControllerAccept200ResponseData,
    _$AlumniContributionModelControllerAccept200ResponseData
  ];

  @override
  final String wireName =
      r'AlumniContributionModelControllerAccept200ResponseData';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniContributionModelControllerAccept200ResponseData object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {}

  @override
  Object serialize(
    Serializers serializers,
    AlumniContributionModelControllerAccept200ResponseData object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final oneOf = object.oneOf;
    return serializers.serialize(oneOf.value,
        specifiedType: FullType(oneOf.valueType))!;
  }

  @override
  AlumniContributionModelControllerAccept200ResponseData deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        AlumniContributionModelControllerAccept200ResponseDataBuilder();
    Object? oneOfDataSrc;
    final targetType = const FullType(OneOf, [
      FullType(AlumniContributionInKindAcceptResponseDto),
      FullType(AlumniContributionEngagementTransitionResponseDto),
    ]);
    oneOfDataSrc = serialized;
    result.oneOf = serializers.deserialize(oneOfDataSrc,
        specifiedType: targetType) as OneOf;
    return result.build();
  }
}

class AlumniContributionModelControllerAccept200ResponseDataStateEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SCHEDULED')
  static const AlumniContributionModelControllerAccept200ResponseDataStateEnum
      SCHEDULED =
      _$alumniContributionModelControllerAccept200ResponseDataStateEnum_SCHEDULED;
  @BuiltValueEnumConst(wireName: r'COMPLETED_EVIDENCED')
  static const AlumniContributionModelControllerAccept200ResponseDataStateEnum
      COMPLETED_EVIDENCED =
      _$alumniContributionModelControllerAccept200ResponseDataStateEnum_COMPLETED_EVIDENCED;

  static Serializer<
          AlumniContributionModelControllerAccept200ResponseDataStateEnum>
      get serializer =>
          _$alumniContributionModelControllerAccept200ResponseDataStateEnumSerializer;

  const AlumniContributionModelControllerAccept200ResponseDataStateEnum._(
      String name)
      : super(name);

  static BuiltSet<
          AlumniContributionModelControllerAccept200ResponseDataStateEnum>
      get values =>
          _$alumniContributionModelControllerAccept200ResponseDataStateEnumValues;
  static AlumniContributionModelControllerAccept200ResponseDataStateEnum valueOf(
          String name) =>
      _$alumniContributionModelControllerAccept200ResponseDataStateEnumValueOf(
          name);
}

class AlumniContributionModelControllerAccept200ResponseDataMonetaryAmountEnum
    extends EnumClass {
  static Serializer<
          AlumniContributionModelControllerAccept200ResponseDataMonetaryAmountEnum>
      get serializer =>
          _$alumniContributionModelControllerAccept200ResponseDataMonetaryAmountEnumSerializer;

  const AlumniContributionModelControllerAccept200ResponseDataMonetaryAmountEnum._(
      String name)
      : super(name);

  static BuiltSet<
          AlumniContributionModelControllerAccept200ResponseDataMonetaryAmountEnum>
      get values =>
          _$alumniContributionModelControllerAccept200ResponseDataMonetaryAmountEnumValues;
  static AlumniContributionModelControllerAccept200ResponseDataMonetaryAmountEnum
      valueOf(String name) =>
          _$alumniContributionModelControllerAccept200ResponseDataMonetaryAmountEnumValueOf(
              name);
}

class AlumniContributionModelControllerAccept200ResponseDataFamilyEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'engagement')
  static const AlumniContributionModelControllerAccept200ResponseDataFamilyEnum
      engagement =
      _$alumniContributionModelControllerAccept200ResponseDataFamilyEnum_engagement;

  static Serializer<
          AlumniContributionModelControllerAccept200ResponseDataFamilyEnum>
      get serializer =>
          _$alumniContributionModelControllerAccept200ResponseDataFamilyEnumSerializer;

  const AlumniContributionModelControllerAccept200ResponseDataFamilyEnum._(
      String name)
      : super(name);

  static BuiltSet<
          AlumniContributionModelControllerAccept200ResponseDataFamilyEnum>
      get values =>
          _$alumniContributionModelControllerAccept200ResponseDataFamilyEnumValues;
  static AlumniContributionModelControllerAccept200ResponseDataFamilyEnum valueOf(
          String name) =>
      _$alumniContributionModelControllerAccept200ResponseDataFamilyEnumValueOf(
          name);
}
