//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_transfer_item_dto.g.dart';

/// AssetTransferItemDto
///
/// Properties:
/// * [assetId] - Asset ID
/// * [toUser] - Recipient user ID
/// * [toLocation] - New location
@BuiltValue()
abstract class AssetTransferItemDto
    implements Built<AssetTransferItemDto, AssetTransferItemDtoBuilder> {
  /// Asset ID
  @BuiltValueField(wireName: r'asset_id')
  String get assetId;

  /// Recipient user ID
  @BuiltValueField(wireName: r'to_user')
  String get toUser;

  /// New location
  @BuiltValueField(wireName: r'to_location')
  String? get toLocation;

  AssetTransferItemDto._();

  factory AssetTransferItemDto([void updates(AssetTransferItemDtoBuilder b)]) =
      _$AssetTransferItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetTransferItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetTransferItemDto> get serializer =>
      _$AssetTransferItemDtoSerializer();
}

class _$AssetTransferItemDtoSerializer
    implements PrimitiveSerializer<AssetTransferItemDto> {
  @override
  final Iterable<Type> types = const [
    AssetTransferItemDto,
    _$AssetTransferItemDto,
  ];

  @override
  final String wireName = r'AssetTransferItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetTransferItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'asset_id';
    yield serializers.serialize(
      object.assetId,
      specifiedType: const FullType(String),
    );
    yield r'to_user';
    yield serializers.serialize(
      object.toUser,
      specifiedType: const FullType(String),
    );
    if (object.toLocation != null) {
      yield r'to_location';
      yield serializers.serialize(
        object.toLocation,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetTransferItemDto object, {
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
    required AssetTransferItemDtoBuilder result,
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
        case r'to_user':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.toUser = valueDes;
          break;
        case r'to_location':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.toLocation = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetTransferItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetTransferItemDtoBuilder();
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
