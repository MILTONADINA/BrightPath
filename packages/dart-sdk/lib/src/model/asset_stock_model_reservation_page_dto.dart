//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/asset_stock_model_reservation_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_stock_model_reservation_page_dto.g.dart';

/// AssetStockModelReservationPageDto
///
/// Properties:
/// * [itemId]
/// * [unit]
/// * [nextCursor]
/// * [items]
@BuiltValue()
abstract class AssetStockModelReservationPageDto
    implements
        Built<
          AssetStockModelReservationPageDto,
          AssetStockModelReservationPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'item_id')
  String get itemId;

  @BuiltValueField(wireName: r'unit')
  String get unit;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'items')
  BuiltList<AssetStockModelReservationDto> get items;

  AssetStockModelReservationPageDto._();

  factory AssetStockModelReservationPageDto([
    void updates(AssetStockModelReservationPageDtoBuilder b),
  ]) = _$AssetStockModelReservationPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetStockModelReservationPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetStockModelReservationPageDto> get serializer =>
      _$AssetStockModelReservationPageDtoSerializer();
}

class _$AssetStockModelReservationPageDtoSerializer
    implements PrimitiveSerializer<AssetStockModelReservationPageDto> {
  @override
  final Iterable<Type> types = const [
    AssetStockModelReservationPageDto,
    _$AssetStockModelReservationPageDto,
  ];

  @override
  final String wireName = r'AssetStockModelReservationPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetStockModelReservationPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'item_id';
    yield serializers.serialize(
      object.itemId,
      specifiedType: const FullType(String),
    );
    yield r'unit';
    yield serializers.serialize(
      object.unit,
      specifiedType: const FullType(String),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(AssetStockModelReservationDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetStockModelReservationPageDto object, {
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
    required AssetStockModelReservationPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'item_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.itemId = valueDes;
          break;
        case r'unit':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.unit = valueDes;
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
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AssetStockModelReservationDto),
                    ]),
                  )
                  as BuiltList<AssetStockModelReservationDto>;
          result.items.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetStockModelReservationPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetStockModelReservationPageDtoBuilder();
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
