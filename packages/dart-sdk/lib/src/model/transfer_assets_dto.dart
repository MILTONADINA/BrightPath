//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/asset_transfer_item_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transfer_assets_dto.g.dart';

/// TransferAssetsDto
///
/// Properties:
/// * [transfers] - Array of transfer items (1..100)
@BuiltValue()
abstract class TransferAssetsDto
    implements Built<TransferAssetsDto, TransferAssetsDtoBuilder> {
  /// Array of transfer items (1..100)
  @BuiltValueField(wireName: r'transfers')
  BuiltList<AssetTransferItemDto> get transfers;

  TransferAssetsDto._();

  factory TransferAssetsDto([void updates(TransferAssetsDtoBuilder b)]) =
      _$TransferAssetsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TransferAssetsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TransferAssetsDto> get serializer =>
      _$TransferAssetsDtoSerializer();
}

class _$TransferAssetsDtoSerializer
    implements PrimitiveSerializer<TransferAssetsDto> {
  @override
  final Iterable<Type> types = const [TransferAssetsDto, _$TransferAssetsDto];

  @override
  final String wireName = r'TransferAssetsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TransferAssetsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'transfers';
    yield serializers.serialize(
      object.transfers,
      specifiedType: const FullType(BuiltList, [
        FullType(AssetTransferItemDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TransferAssetsDto object, {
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
    required TransferAssetsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'transfers':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AssetTransferItemDto),
                    ]),
                  )
                  as BuiltList<AssetTransferItemDto>;
          result.transfers.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TransferAssetsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TransferAssetsDtoBuilder();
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
