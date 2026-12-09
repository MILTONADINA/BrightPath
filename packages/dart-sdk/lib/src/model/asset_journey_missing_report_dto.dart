//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/asset_journey_missing_row_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/asset_journey_custody_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_missing_report_dto.g.dart';

/// AssetJourneyMissingReportDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class AssetJourneyMissingReportDto
    implements
        Built<
          AssetJourneyMissingReportDto,
          AssetJourneyMissingReportDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<AssetJourneyMissingRowDto> get data;

  @BuiltValueField(wireName: r'meta')
  AssetJourneyCustodyMetaDto get meta;

  AssetJourneyMissingReportDto._();

  factory AssetJourneyMissingReportDto([
    void updates(AssetJourneyMissingReportDtoBuilder b),
  ]) = _$AssetJourneyMissingReportDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetJourneyMissingReportDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyMissingReportDto> get serializer =>
      _$AssetJourneyMissingReportDtoSerializer();
}

class _$AssetJourneyMissingReportDtoSerializer
    implements PrimitiveSerializer<AssetJourneyMissingReportDto> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyMissingReportDto,
    _$AssetJourneyMissingReportDto,
  ];

  @override
  final String wireName = r'AssetJourneyMissingReportDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyMissingReportDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(AssetJourneyMissingRowDto),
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
    AssetJourneyMissingReportDto object, {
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
    required AssetJourneyMissingReportDtoBuilder result,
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
                      FullType(AssetJourneyMissingRowDto),
                    ]),
                  )
                  as BuiltList<AssetJourneyMissingRowDto>;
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
  AssetJourneyMissingReportDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyMissingReportDtoBuilder();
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
