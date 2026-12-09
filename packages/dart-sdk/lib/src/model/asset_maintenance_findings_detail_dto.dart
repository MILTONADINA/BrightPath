//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/asset_maintenance_finding_part_dto.dart';
import 'package:brightpath_api/src/model/asset_maintenance_meter_reading_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_maintenance_findings_detail_dto.g.dart';

/// AssetMaintenanceFindingsDetailDto
///
/// Properties:
/// * [parts]
/// * [meterReadings]
@BuiltValue()
abstract class AssetMaintenanceFindingsDetailDto
    implements
        Built<
          AssetMaintenanceFindingsDetailDto,
          AssetMaintenanceFindingsDetailDtoBuilder
        > {
  @BuiltValueField(wireName: r'parts')
  BuiltList<AssetMaintenanceFindingPartDto> get parts;

  @BuiltValueField(wireName: r'meter_readings')
  BuiltList<AssetMaintenanceMeterReadingDto> get meterReadings;

  AssetMaintenanceFindingsDetailDto._();

  factory AssetMaintenanceFindingsDetailDto([
    void updates(AssetMaintenanceFindingsDetailDtoBuilder b),
  ]) = _$AssetMaintenanceFindingsDetailDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetMaintenanceFindingsDetailDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetMaintenanceFindingsDetailDto> get serializer =>
      _$AssetMaintenanceFindingsDetailDtoSerializer();
}

class _$AssetMaintenanceFindingsDetailDtoSerializer
    implements PrimitiveSerializer<AssetMaintenanceFindingsDetailDto> {
  @override
  final Iterable<Type> types = const [
    AssetMaintenanceFindingsDetailDto,
    _$AssetMaintenanceFindingsDetailDto,
  ];

  @override
  final String wireName = r'AssetMaintenanceFindingsDetailDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetMaintenanceFindingsDetailDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'parts';
    yield serializers.serialize(
      object.parts,
      specifiedType: const FullType(BuiltList, [
        FullType(AssetMaintenanceFindingPartDto),
      ]),
    );
    yield r'meter_readings';
    yield serializers.serialize(
      object.meterReadings,
      specifiedType: const FullType(BuiltList, [
        FullType(AssetMaintenanceMeterReadingDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetMaintenanceFindingsDetailDto object, {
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
    required AssetMaintenanceFindingsDetailDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'parts':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AssetMaintenanceFindingPartDto),
                    ]),
                  )
                  as BuiltList<AssetMaintenanceFindingPartDto>;
          result.parts.replace(valueDes);
          break;
        case r'meter_readings':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AssetMaintenanceMeterReadingDto),
                    ]),
                  )
                  as BuiltList<AssetMaintenanceMeterReadingDto>;
          result.meterReadings.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetMaintenanceFindingsDetailDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetMaintenanceFindingsDetailDtoBuilder();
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
