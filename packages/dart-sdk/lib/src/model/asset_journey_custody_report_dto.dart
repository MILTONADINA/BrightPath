//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/asset_journey_custody_row_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/asset_journey_custody_cohort_dto.dart';
import 'package:brightpath_api/src/model/asset_journey_custody_completeness_dto.dart';
import 'package:brightpath_api/src/model/asset_journey_custody_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_custody_report_dto.g.dart';

/// AssetJourneyCustodyReportDto
///
/// Properties:
/// * [cohort]
/// * [completeness]
/// * [data]
/// * [meta]
@BuiltValue()
abstract class AssetJourneyCustodyReportDto
    implements
        Built<
          AssetJourneyCustodyReportDto,
          AssetJourneyCustodyReportDtoBuilder
        > {
  @BuiltValueField(wireName: r'cohort')
  AssetJourneyCustodyCohortDto get cohort;

  @BuiltValueField(wireName: r'completeness')
  AssetJourneyCustodyCompletenessDto get completeness;

  @BuiltValueField(wireName: r'data')
  BuiltList<AssetJourneyCustodyRowDto> get data;

  @BuiltValueField(wireName: r'meta')
  AssetJourneyCustodyMetaDto get meta;

  AssetJourneyCustodyReportDto._();

  factory AssetJourneyCustodyReportDto([
    void updates(AssetJourneyCustodyReportDtoBuilder b),
  ]) = _$AssetJourneyCustodyReportDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetJourneyCustodyReportDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyCustodyReportDto> get serializer =>
      _$AssetJourneyCustodyReportDtoSerializer();
}

class _$AssetJourneyCustodyReportDtoSerializer
    implements PrimitiveSerializer<AssetJourneyCustodyReportDto> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyCustodyReportDto,
    _$AssetJourneyCustodyReportDto,
  ];

  @override
  final String wireName = r'AssetJourneyCustodyReportDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyCustodyReportDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'cohort';
    yield serializers.serialize(
      object.cohort,
      specifiedType: const FullType(AssetJourneyCustodyCohortDto),
    );
    yield r'completeness';
    yield serializers.serialize(
      object.completeness,
      specifiedType: const FullType(AssetJourneyCustodyCompletenessDto),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(AssetJourneyCustodyRowDto),
      ]),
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
    AssetJourneyCustodyReportDto object, {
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
    required AssetJourneyCustodyReportDtoBuilder result,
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
                    specifiedType: const FullType(AssetJourneyCustodyCohortDto),
                  )
                  as AssetJourneyCustodyCohortDto;
          result.cohort.replace(valueDes);
          break;
        case r'completeness':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AssetJourneyCustodyCompletenessDto,
                    ),
                  )
                  as AssetJourneyCustodyCompletenessDto;
          result.completeness.replace(valueDes);
          break;
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AssetJourneyCustodyRowDto),
                    ]),
                  )
                  as BuiltList<AssetJourneyCustodyRowDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(AssetJourneyCustodyMetaDto),
                  )
                  as AssetJourneyCustodyMetaDto;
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
  AssetJourneyCustodyReportDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyCustodyReportDtoBuilder();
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
