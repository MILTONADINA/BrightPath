//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_alerts_meta_dto.g.dart';

/// AssetJourneyAlertsMetaDto
///
/// Properties:
/// * [page] - Always 1: pages are reached through next_cursor
/// * [limit]
/// * [total]
/// * [hasMore]
/// * [truncated] - True when a source exceeded the per-request scan cap
@BuiltValue()
abstract class AssetJourneyAlertsMetaDto
    implements
        Built<AssetJourneyAlertsMetaDto, AssetJourneyAlertsMetaDtoBuilder> {
  /// Always 1: pages are reached through next_cursor
  @Deprecated('page has been deprecated')
  @BuiltValueField(wireName: r'page')
  int get page;

  @BuiltValueField(wireName: r'limit')
  int get limit;

  @BuiltValueField(wireName: r'total')
  int get total;

  @BuiltValueField(wireName: r'hasMore')
  bool get hasMore;

  /// True when a source exceeded the per-request scan cap
  @BuiltValueField(wireName: r'truncated')
  bool get truncated;

  AssetJourneyAlertsMetaDto._();

  factory AssetJourneyAlertsMetaDto(
          [void updates(AssetJourneyAlertsMetaDtoBuilder b)]) =
      _$AssetJourneyAlertsMetaDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetJourneyAlertsMetaDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyAlertsMetaDto> get serializer =>
      _$AssetJourneyAlertsMetaDtoSerializer();
}

class _$AssetJourneyAlertsMetaDtoSerializer
    implements PrimitiveSerializer<AssetJourneyAlertsMetaDto> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyAlertsMetaDto,
    _$AssetJourneyAlertsMetaDto
  ];

  @override
  final String wireName = r'AssetJourneyAlertsMetaDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyAlertsMetaDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'page';
    yield serializers.serialize(
      object.page,
      specifiedType: const FullType(int),
    );
    yield r'limit';
    yield serializers.serialize(
      object.limit,
      specifiedType: const FullType(int),
    );
    yield r'total';
    yield serializers.serialize(
      object.total,
      specifiedType: const FullType(int),
    );
    yield r'hasMore';
    yield serializers.serialize(
      object.hasMore,
      specifiedType: const FullType(bool),
    );
    yield r'truncated';
    yield serializers.serialize(
      object.truncated,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetJourneyAlertsMetaDto object, {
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
    required AssetJourneyAlertsMetaDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'page':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.page = valueDes;
          break;
        case r'limit':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.limit = valueDes;
          break;
        case r'total':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.total = valueDes;
          break;
        case r'hasMore':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.hasMore = valueDes;
          break;
        case r'truncated':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.truncated = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetJourneyAlertsMetaDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyAlertsMetaDtoBuilder();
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
