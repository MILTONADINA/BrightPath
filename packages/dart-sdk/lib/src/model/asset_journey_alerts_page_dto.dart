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
/// * [pagination] - Paging mode (API_DESIGN_SPEC §1): each page reflects current authorized state; no snapshot completeness claim
/// * [data]
/// * [nextCursor] - Opaque cursor for the next page, bound to this endpoint, filters, tenant and school scope; null on the last page
/// * [meta]
@BuiltValue()
abstract class AssetJourneyAlertsPageDto
    implements
        Built<AssetJourneyAlertsPageDto, AssetJourneyAlertsPageDtoBuilder> {
  /// Paging mode (API_DESIGN_SPEC §1): each page reflects current authorized state; no snapshot completeness claim
  @BuiltValueField(wireName: r'pagination')
  AssetJourneyAlertsPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<AssetJourneyAlertRowDto> get data;

  /// Opaque cursor for the next page, bound to this endpoint, filters, tenant and school scope; null on the last page
  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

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
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(AssetJourneyAlertsPageDtoPaginationEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(AssetJourneyAlertRowDto)]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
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
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(AssetJourneyAlertsPageDtoPaginationEnum),
          ) as AssetJourneyAlertsPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(AssetJourneyAlertRowDto)]),
          ) as BuiltList<AssetJourneyAlertRowDto>;
          result.data.replace(valueDes);
          break;
        case r'next_cursor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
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

class AssetJourneyAlertsPageDtoPaginationEnum extends EnumClass {
  /// Paging mode (API_DESIGN_SPEC §1): each page reflects current authorized state; no snapshot completeness claim
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const AssetJourneyAlertsPageDtoPaginationEnum LIVE_KEYSET =
      _$assetJourneyAlertsPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<AssetJourneyAlertsPageDtoPaginationEnum> get serializer =>
      _$assetJourneyAlertsPageDtoPaginationEnumSerializer;

  const AssetJourneyAlertsPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<AssetJourneyAlertsPageDtoPaginationEnum> get values =>
      _$assetJourneyAlertsPageDtoPaginationEnumValues;
  static AssetJourneyAlertsPageDtoPaginationEnum valueOf(String name) =>
      _$assetJourneyAlertsPageDtoPaginationEnumValueOf(name);
}
