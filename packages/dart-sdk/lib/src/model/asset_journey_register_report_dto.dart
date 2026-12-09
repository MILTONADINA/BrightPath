//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/asset_journey_register_cohort_dto.dart';
import 'package:brightpath_api/src/model/asset_journey_register_row_dto.dart';
import 'package:brightpath_api/src/model/asset_journey_custody_meta_dto.dart';
import 'package:brightpath_api/src/model/asset_journey_register_completeness_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_register_report_dto.g.dart';

/// AssetJourneyRegisterReportDto
///
/// Properties:
/// * [cohort]
/// * [completeness]
/// * [data]
/// * [meta]
@BuiltValue()
abstract class AssetJourneyRegisterReportDto
    implements
        Built<
          AssetJourneyRegisterReportDto,
          AssetJourneyRegisterReportDtoBuilder
        > {
  @BuiltValueField(wireName: r'cohort')
  AssetJourneyRegisterCohortDto get cohort;

  @BuiltValueField(wireName: r'completeness')
  AssetJourneyRegisterCompletenessDto get completeness;

  @BuiltValueField(wireName: r'data')
  BuiltList<AssetJourneyRegisterRowDto> get data;

  @BuiltValueField(wireName: r'meta')
  AssetJourneyCustodyMetaDto get meta;

  AssetJourneyRegisterReportDto._();

  factory AssetJourneyRegisterReportDto([
    void updates(AssetJourneyRegisterReportDtoBuilder b),
  ]) = _$AssetJourneyRegisterReportDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetJourneyRegisterReportDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyRegisterReportDto> get serializer =>
      _$AssetJourneyRegisterReportDtoSerializer();
}

class _$AssetJourneyRegisterReportDtoSerializer
    implements PrimitiveSerializer<AssetJourneyRegisterReportDto> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyRegisterReportDto,
    _$AssetJourneyRegisterReportDto,
  ];

  @override
  final String wireName = r'AssetJourneyRegisterReportDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyRegisterReportDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'cohort';
    yield serializers.serialize(
      object.cohort,
      specifiedType: const FullType(AssetJourneyRegisterCohortDto),
    );
    yield r'completeness';
    yield serializers.serialize(
      object.completeness,
      specifiedType: const FullType(AssetJourneyRegisterCompletenessDto),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(AssetJourneyRegisterRowDto),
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
    AssetJourneyRegisterReportDto object, {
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
    required AssetJourneyRegisterReportDtoBuilder result,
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
                      AssetJourneyRegisterCohortDto,
                    ),
                  )
                  as AssetJourneyRegisterCohortDto;
          result.cohort.replace(valueDes);
          break;
        case r'completeness':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AssetJourneyRegisterCompletenessDto,
                    ),
                  )
                  as AssetJourneyRegisterCompletenessDto;
          result.completeness.replace(valueDes);
          break;
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AssetJourneyRegisterRowDto),
                    ]),
                  )
                  as BuiltList<AssetJourneyRegisterRowDto>;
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
  AssetJourneyRegisterReportDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyRegisterReportDtoBuilder();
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
