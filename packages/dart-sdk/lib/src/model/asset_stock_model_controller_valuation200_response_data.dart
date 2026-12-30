//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/asset_stock_model_valuation_source_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/asset_stock_model_valuation_missing_dto.dart';
import 'package:brightpath_api/src/model/asset_stock_model_valuation_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';
import 'package:one_of/one_of.dart';

part 'asset_stock_model_controller_valuation200_response_data.g.dart';

/// AssetStockModelControllerValuation200ResponseData
///
/// Properties:
/// * [amount]
/// * [currency]
/// * [policyVersion]
/// * [sources]
/// * [status]
/// * [reason]
/// * [assetId]
/// * [asOf]
@BuiltValue()
abstract class AssetStockModelControllerValuation200ResponseData
    implements
        Built<AssetStockModelControllerValuation200ResponseData,
            AssetStockModelControllerValuation200ResponseDataBuilder> {
  /// One Of [AssetStockModelValuationDto], [AssetStockModelValuationMissingDto]
  OneOf get oneOf;

  AssetStockModelControllerValuation200ResponseData._();

  factory AssetStockModelControllerValuation200ResponseData(
          [void updates(
              AssetStockModelControllerValuation200ResponseDataBuilder b)]) =
      _$AssetStockModelControllerValuation200ResponseData;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
          AssetStockModelControllerValuation200ResponseDataBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetStockModelControllerValuation200ResponseData>
      get serializer =>
          _$AssetStockModelControllerValuation200ResponseDataSerializer();
}

class _$AssetStockModelControllerValuation200ResponseDataSerializer
    implements
        PrimitiveSerializer<AssetStockModelControllerValuation200ResponseData> {
  @override
  final Iterable<Type> types = const [
    AssetStockModelControllerValuation200ResponseData,
    _$AssetStockModelControllerValuation200ResponseData
  ];

  @override
  final String wireName = r'AssetStockModelControllerValuation200ResponseData';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetStockModelControllerValuation200ResponseData object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {}

  @override
  Object serialize(
    Serializers serializers,
    AssetStockModelControllerValuation200ResponseData object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final oneOf = object.oneOf;
    return serializers.serialize(oneOf.value,
        specifiedType: FullType(oneOf.valueType))!;
  }

  @override
  AssetStockModelControllerValuation200ResponseData deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetStockModelControllerValuation200ResponseDataBuilder();
    Object? oneOfDataSrc;
    final targetType = const FullType(OneOf, [
      FullType(AssetStockModelValuationDto),
      FullType(AssetStockModelValuationMissingDto),
    ]);
    oneOfDataSrc = serialized;
    result.oneOf = serializers.deserialize(oneOfDataSrc,
        specifiedType: targetType) as OneOf;
    return result.build();
  }
}

class AssetStockModelControllerValuation200ResponseDataStatusEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'POLICY_MISSING')
  static const AssetStockModelControllerValuation200ResponseDataStatusEnum
      POLICY_MISSING =
      _$assetStockModelControllerValuation200ResponseDataStatusEnum_POLICY_MISSING;

  static Serializer<AssetStockModelControllerValuation200ResponseDataStatusEnum>
      get serializer =>
          _$assetStockModelControllerValuation200ResponseDataStatusEnumSerializer;

  const AssetStockModelControllerValuation200ResponseDataStatusEnum._(
      String name)
      : super(name);

  static BuiltSet<AssetStockModelControllerValuation200ResponseDataStatusEnum>
      get values =>
          _$assetStockModelControllerValuation200ResponseDataStatusEnumValues;
  static AssetStockModelControllerValuation200ResponseDataStatusEnum valueOf(
          String name) =>
      _$assetStockModelControllerValuation200ResponseDataStatusEnumValueOf(
          name);
}

class AssetStockModelControllerValuation200ResponseDataReasonEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'UNVERSIONED')
  static const AssetStockModelControllerValuation200ResponseDataReasonEnum
      UNVERSIONED =
      _$assetStockModelControllerValuation200ResponseDataReasonEnum_UNVERSIONED;
  @BuiltValueEnumConst(wireName: r'NO_VERSION_IN_FORCE')
  static const AssetStockModelControllerValuation200ResponseDataReasonEnum
      NO_VERSION_IN_FORCE =
      _$assetStockModelControllerValuation200ResponseDataReasonEnum_NO_VERSION_IN_FORCE;
  @BuiltValueEnumConst(wireName: r'ACCOUNTING_POLICY_UNAVAILABLE')
  static const AssetStockModelControllerValuation200ResponseDataReasonEnum
      ACCOUNTING_POLICY_UNAVAILABLE =
      _$assetStockModelControllerValuation200ResponseDataReasonEnum_ACCOUNTING_POLICY_UNAVAILABLE;
  @BuiltValueEnumConst(wireName: r'ACCOUNTING_VERSION_NOT_IN_FORCE')
  static const AssetStockModelControllerValuation200ResponseDataReasonEnum
      ACCOUNTING_VERSION_NOT_IN_FORCE =
      _$assetStockModelControllerValuation200ResponseDataReasonEnum_ACCOUNTING_VERSION_NOT_IN_FORCE;
  @BuiltValueEnumConst(wireName: r'ACCOUNTING_METHOD_UNDECIDED')
  static const AssetStockModelControllerValuation200ResponseDataReasonEnum
      ACCOUNTING_METHOD_UNDECIDED =
      _$assetStockModelControllerValuation200ResponseDataReasonEnum_ACCOUNTING_METHOD_UNDECIDED;

  static Serializer<AssetStockModelControllerValuation200ResponseDataReasonEnum>
      get serializer =>
          _$assetStockModelControllerValuation200ResponseDataReasonEnumSerializer;

  const AssetStockModelControllerValuation200ResponseDataReasonEnum._(
      String name)
      : super(name);

  static BuiltSet<AssetStockModelControllerValuation200ResponseDataReasonEnum>
      get values =>
          _$assetStockModelControllerValuation200ResponseDataReasonEnumValues;
  static AssetStockModelControllerValuation200ResponseDataReasonEnum valueOf(
          String name) =>
      _$assetStockModelControllerValuation200ResponseDataReasonEnumValueOf(
          name);
}
