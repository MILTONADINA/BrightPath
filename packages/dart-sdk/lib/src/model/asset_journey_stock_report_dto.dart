//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/asset_journey_stock_completeness_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/asset_journey_stock_row_dto.dart';
import 'package:brightpath_api/src/model/asset_journey_stock_cohort_dto.dart';
import 'package:brightpath_api/src/model/asset_journey_custody_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_stock_report_dto.g.dart';

/// AssetJourneyStockReportDto
///
/// Properties:
/// * [cohort]
/// * [completeness]
/// * [data]
/// * [meta]
@BuiltValue()
abstract class AssetJourneyStockReportDto
    implements
        Built<AssetJourneyStockReportDto, AssetJourneyStockReportDtoBuilder> {
  @BuiltValueField(wireName: r'cohort')
  AssetJourneyStockCohortDto get cohort;

  @BuiltValueField(wireName: r'completeness')
  AssetJourneyStockCompletenessDto get completeness;

  @BuiltValueField(wireName: r'data')
  BuiltList<AssetJourneyStockRowDto> get data;

  @BuiltValueField(wireName: r'meta')
  AssetJourneyCustodyMetaDto get meta;

  AssetJourneyStockReportDto._();

  factory AssetJourneyStockReportDto(
          [void updates(AssetJourneyStockReportDtoBuilder b)]) =
      _$AssetJourneyStockReportDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetJourneyStockReportDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyStockReportDto> get serializer =>
      _$AssetJourneyStockReportDtoSerializer();
}

class _$AssetJourneyStockReportDtoSerializer
    implements PrimitiveSerializer<AssetJourneyStockReportDto> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyStockReportDto,
    _$AssetJourneyStockReportDto
  ];

  @override
  final String wireName = r'AssetJourneyStockReportDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyStockReportDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'cohort';
    yield serializers.serialize(
      object.cohort,
      specifiedType: const FullType(AssetJourneyStockCohortDto),
    );
    yield r'completeness';
    yield serializers.serialize(
      object.completeness,
      specifiedType: const FullType(AssetJourneyStockCompletenessDto),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(AssetJourneyStockRowDto)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(AssetJourneyCustodyMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetJourneyStockReportDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required AssetJourneyStockReportDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'cohort':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(AssetJourneyStockCohortDto),
          ) as AssetJourneyStockCohortDto;
          result.cohort.replace(valueDes);
          break;
        case r'completeness':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(AssetJourneyStockCompletenessDto),
          ) as AssetJourneyStockCompletenessDto;
          result.completeness.replace(valueDes);
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(AssetJourneyStockRowDto)]),
          ) as BuiltList<AssetJourneyStockRowDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(AssetJourneyCustodyMetaDto),
          ) as AssetJourneyCustodyMetaDto;
          result.meta.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetJourneyStockReportDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyStockReportDtoBuilder();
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
