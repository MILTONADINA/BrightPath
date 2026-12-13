//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/asset_journey_alert_row_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/asset_journey_alerts_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_alerts_page_dto.g.dart';

/// AssetJourneyAlertsPageDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class AssetJourneyAlertsPageDto
    implements
        Built<AssetJourneyAlertsPageDto, AssetJourneyAlertsPageDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<AssetJourneyAlertRowDto> get data;

  @BuiltValueField(wireName: r'meta')
  AssetJourneyAlertsMetaDto get meta;

  AssetJourneyAlertsPageDto._();

  factory AssetJourneyAlertsPageDto(
          [void updates(AssetJourneyAlertsPageDtoBuilder b)]) =
      _$AssetJourneyAlertsPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetJourneyAlertsPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyAlertsPageDto> get serializer =>
      _$AssetJourneyAlertsPageDtoSerializer();
}

class _$AssetJourneyAlertsPageDtoSerializer
    implements PrimitiveSerializer<AssetJourneyAlertsPageDto> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyAlertsPageDto,
    _$AssetJourneyAlertsPageDto
  ];

  @override
  final String wireName = r'AssetJourneyAlertsPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyAlertsPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(AssetJourneyAlertRowDto)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(AssetJourneyAlertsMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetJourneyAlertsPageDto object, {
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
    required AssetJourneyAlertsPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(AssetJourneyAlertRowDto)]),
          ) as BuiltList<AssetJourneyAlertRowDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(AssetJourneyAlertsMetaDto),
          ) as AssetJourneyAlertsMetaDto;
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
  AssetJourneyAlertsPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyAlertsPageDtoBuilder();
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
