//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/asset_maintenance_work_order_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_maintenance_page_dto.g.dart';

/// AssetMaintenancePageDto
///
/// Properties:
/// * [assetId]
/// * [items]
/// * [nextCursor]
/// * [chainsComplete] - False when a completion chain on this page was cut at its bound
@BuiltValue()
abstract class AssetMaintenancePageDto
    implements Built<AssetMaintenancePageDto, AssetMaintenancePageDtoBuilder> {
  @BuiltValueField(wireName: r'asset_id')
  String get assetId;

  @BuiltValueField(wireName: r'items')
  BuiltList<AssetMaintenanceWorkOrderDto> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  /// False when a completion chain on this page was cut at its bound
  @BuiltValueField(wireName: r'chains_complete')
  bool get chainsComplete;

  AssetMaintenancePageDto._();

  factory AssetMaintenancePageDto([
    void updates(AssetMaintenancePageDtoBuilder b),
  ]) = _$AssetMaintenancePageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetMaintenancePageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetMaintenancePageDto> get serializer =>
      _$AssetMaintenancePageDtoSerializer();
}

class _$AssetMaintenancePageDtoSerializer
    implements PrimitiveSerializer<AssetMaintenancePageDto> {
  @override
  final Iterable<Type> types = const [
    AssetMaintenancePageDto,
    _$AssetMaintenancePageDto,
  ];

  @override
  final String wireName = r'AssetMaintenancePageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetMaintenancePageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'asset_id';
    yield serializers.serialize(
      object.assetId,
      specifiedType: const FullType(String),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(AssetMaintenanceWorkOrderDto),
      ]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'chains_complete';
    yield serializers.serialize(
      object.chainsComplete,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetMaintenancePageDto object, {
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
    required AssetMaintenancePageDtoBuilder result,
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
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AssetMaintenanceWorkOrderDto),
                    ]),
                  )
                  as BuiltList<AssetMaintenanceWorkOrderDto>;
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
        case r'chains_complete':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.chainsComplete = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetMaintenancePageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetMaintenancePageDtoBuilder();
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
