//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/asset_journey_out_of_service_row_dto.dart';
import 'package:brightpath_api/src/model/asset_journey_custody_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_maintenance_report_dto.g.dart';

/// AssetJourneyMaintenanceReportDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class AssetJourneyMaintenanceReportDto
    implements
        Built<
          AssetJourneyMaintenanceReportDto,
          AssetJourneyMaintenanceReportDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<AssetJourneyOutOfServiceRowDto> get data;

  @BuiltValueField(wireName: r'meta')
  AssetJourneyCustodyMetaDto get meta;

  AssetJourneyMaintenanceReportDto._();

  factory AssetJourneyMaintenanceReportDto([
    void updates(AssetJourneyMaintenanceReportDtoBuilder b),
  ]) = _$AssetJourneyMaintenanceReportDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetJourneyMaintenanceReportDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyMaintenanceReportDto> get serializer =>
      _$AssetJourneyMaintenanceReportDtoSerializer();
}

class _$AssetJourneyMaintenanceReportDtoSerializer
    implements PrimitiveSerializer<AssetJourneyMaintenanceReportDto> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyMaintenanceReportDto,
    _$AssetJourneyMaintenanceReportDto,
  ];

  @override
  final String wireName = r'AssetJourneyMaintenanceReportDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyMaintenanceReportDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(AssetJourneyOutOfServiceRowDto),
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
    AssetJourneyMaintenanceReportDto object, {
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
    required AssetJourneyMaintenanceReportDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AssetJourneyOutOfServiceRowDto),
                    ]),
                  )
                  as BuiltList<AssetJourneyOutOfServiceRowDto>;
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
  AssetJourneyMaintenanceReportDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyMaintenanceReportDtoBuilder();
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
