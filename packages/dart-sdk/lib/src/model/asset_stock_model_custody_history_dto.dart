//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/asset_stock_model_custody_event_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_stock_model_custody_history_dto.g.dart';

/// AssetStockModelCustodyHistoryDto
///
/// Properties:
/// * [assetId]
/// * [legalOwnerOrganizationId]
/// * [items]
/// * [nextCursor]
@BuiltValue()
abstract class AssetStockModelCustodyHistoryDto
    implements
        Built<
          AssetStockModelCustodyHistoryDto,
          AssetStockModelCustodyHistoryDtoBuilder
        > {
  @BuiltValueField(wireName: r'asset_id')
  String get assetId;

  @BuiltValueField(wireName: r'legal_owner_organization_id')
  String? get legalOwnerOrganizationId;

  @BuiltValueField(wireName: r'items')
  BuiltList<AssetStockModelCustodyEventDto> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  AssetStockModelCustodyHistoryDto._();

  factory AssetStockModelCustodyHistoryDto([
    void updates(AssetStockModelCustodyHistoryDtoBuilder b),
  ]) = _$AssetStockModelCustodyHistoryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetStockModelCustodyHistoryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetStockModelCustodyHistoryDto> get serializer =>
      _$AssetStockModelCustodyHistoryDtoSerializer();
}

class _$AssetStockModelCustodyHistoryDtoSerializer
    implements PrimitiveSerializer<AssetStockModelCustodyHistoryDto> {
  @override
  final Iterable<Type> types = const [
    AssetStockModelCustodyHistoryDto,
    _$AssetStockModelCustodyHistoryDto,
  ];

  @override
  final String wireName = r'AssetStockModelCustodyHistoryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetStockModelCustodyHistoryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'asset_id';
    yield serializers.serialize(
      object.assetId,
      specifiedType: const FullType(String),
    );
    yield r'legal_owner_organization_id';
    yield object.legalOwnerOrganizationId == null
        ? null
        : serializers.serialize(
            object.legalOwnerOrganizationId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(AssetStockModelCustodyEventDto),
      ]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetStockModelCustodyHistoryDto object, {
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
    required AssetStockModelCustodyHistoryDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'asset_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assetId = valueDes;
          break;
        case r'legal_owner_organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.legalOwnerOrganizationId = valueDes;
          break;
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AssetStockModelCustodyEventDto),
                    ]),
                  )
                  as BuiltList<AssetStockModelCustodyEventDto>;
          result.items.replace(valueDes);
          break;
        case r'next_cursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetStockModelCustodyHistoryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetStockModelCustodyHistoryDtoBuilder();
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
