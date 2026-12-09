//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/asset_journey_valuation_cohort_dto.dart';
import 'package:brightpath_api/src/model/asset_journey_valuation_completeness_dto.dart';
import 'package:brightpath_api/src/model/asset_journey_currency_partition_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_valuation_report_dto.g.dart';

/// AssetJourneyValuationReportDto
///
/// Properties:
/// * [cohort]
/// * [valuationStatus]
/// * [basis]
/// * [partitions]
/// * [completeness]
@BuiltValue()
abstract class AssetJourneyValuationReportDto
    implements
        Built<
          AssetJourneyValuationReportDto,
          AssetJourneyValuationReportDtoBuilder
        > {
  @BuiltValueField(wireName: r'cohort')
  AssetJourneyValuationCohortDto get cohort;

  @BuiltValueField(wireName: r'valuationStatus')
  AssetJourneyValuationReportDtoValuationStatusEnum get valuationStatus;
  // enum valuationStatusEnum {  POLICY_MISSING,  };

  @BuiltValueField(wireName: r'basis')
  AssetJourneyValuationReportDtoBasisEnum get basis;
  // enum basisEnum {  RECORDED_PURCHASE_COST,  };

  @BuiltValueField(wireName: r'partitions')
  BuiltList<AssetJourneyCurrencyPartitionDto> get partitions;

  @BuiltValueField(wireName: r'completeness')
  AssetJourneyValuationCompletenessDto get completeness;

  AssetJourneyValuationReportDto._();

  factory AssetJourneyValuationReportDto([
    void updates(AssetJourneyValuationReportDtoBuilder b),
  ]) = _$AssetJourneyValuationReportDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetJourneyValuationReportDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyValuationReportDto> get serializer =>
      _$AssetJourneyValuationReportDtoSerializer();
}

class _$AssetJourneyValuationReportDtoSerializer
    implements PrimitiveSerializer<AssetJourneyValuationReportDto> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyValuationReportDto,
    _$AssetJourneyValuationReportDto,
  ];

  @override
  final String wireName = r'AssetJourneyValuationReportDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyValuationReportDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'cohort';
    yield serializers.serialize(
      object.cohort,
      specifiedType: const FullType(AssetJourneyValuationCohortDto),
    );
    yield r'valuationStatus';
    yield serializers.serialize(
      object.valuationStatus,
      specifiedType: const FullType(
        AssetJourneyValuationReportDtoValuationStatusEnum,
      ),
    );
    yield r'basis';
    yield serializers.serialize(
      object.basis,
      specifiedType: const FullType(AssetJourneyValuationReportDtoBasisEnum),
    );
    yield r'partitions';
    yield serializers.serialize(
      object.partitions,
      specifiedType: const FullType(BuiltList, [
        FullType(AssetJourneyCurrencyPartitionDto),
      ]),
    );
    yield r'completeness';
    yield serializers.serialize(
      object.completeness,
      specifiedType: const FullType(AssetJourneyValuationCompletenessDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetJourneyValuationReportDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required AssetJourneyValuationReportDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'cohort':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AssetJourneyValuationCohortDto,
                    ),
                  )
                  as AssetJourneyValuationCohortDto;
          result.cohort.replace(valueDes);
          break;
        case r'valuationStatus':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AssetJourneyValuationReportDtoValuationStatusEnum,
                    ),
                  )
                  as AssetJourneyValuationReportDtoValuationStatusEnum;
          result.valuationStatus = valueDes;
          break;
        case r'basis':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AssetJourneyValuationReportDtoBasisEnum,
                    ),
                  )
                  as AssetJourneyValuationReportDtoBasisEnum;
          result.basis = valueDes;
          break;
        case r'partitions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AssetJourneyCurrencyPartitionDto),
                    ]),
                  )
                  as BuiltList<AssetJourneyCurrencyPartitionDto>;
          result.partitions.replace(valueDes);
          break;
        case r'completeness':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AssetJourneyValuationCompletenessDto,
                    ),
                  )
                  as AssetJourneyValuationCompletenessDto;
          result.completeness.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetJourneyValuationReportDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyValuationReportDtoBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}

class AssetJourneyValuationReportDtoValuationStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'POLICY_MISSING')
  static const AssetJourneyValuationReportDtoValuationStatusEnum
  POLICY_MISSING =
      _$assetJourneyValuationReportDtoValuationStatusEnum_POLICY_MISSING;

  static Serializer<AssetJourneyValuationReportDtoValuationStatusEnum>
  get serializer =>
      _$assetJourneyValuationReportDtoValuationStatusEnumSerializer;

  const AssetJourneyValuationReportDtoValuationStatusEnum._(String name)
    : super(name);

  static BuiltSet<AssetJourneyValuationReportDtoValuationStatusEnum>
  get values => _$assetJourneyValuationReportDtoValuationStatusEnumValues;
  static AssetJourneyValuationReportDtoValuationStatusEnum valueOf(
    String name,
  ) => _$assetJourneyValuationReportDtoValuationStatusEnumValueOf(name);
}

class AssetJourneyValuationReportDtoBasisEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'RECORDED_PURCHASE_COST')
  static const AssetJourneyValuationReportDtoBasisEnum RECORDED_PURCHASE_COST =
      _$assetJourneyValuationReportDtoBasisEnum_RECORDED_PURCHASE_COST;

  static Serializer<AssetJourneyValuationReportDtoBasisEnum> get serializer =>
      _$assetJourneyValuationReportDtoBasisEnumSerializer;

  const AssetJourneyValuationReportDtoBasisEnum._(String name) : super(name);

  static BuiltSet<AssetJourneyValuationReportDtoBasisEnum> get values =>
      _$assetJourneyValuationReportDtoBasisEnumValues;
  static AssetJourneyValuationReportDtoBasisEnum valueOf(String name) =>
      _$assetJourneyValuationReportDtoBasisEnumValueOf(name);
}
