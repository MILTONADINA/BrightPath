//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/asset_journey_scan_item_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_scan_batch_dto.g.dart';

/// AssetJourneyScanBatchDto
///
/// Properties:
/// * [organizationId]
/// * [items]
@BuiltValue()
abstract class AssetJourneyScanBatchDto
    implements
        Built<AssetJourneyScanBatchDto, AssetJourneyScanBatchDtoBuilder> {
  @BuiltValueField(wireName: r'organizationId')
  String get organizationId;

  @BuiltValueField(wireName: r'items')
  BuiltList<AssetJourneyScanItemDto> get items;

  AssetJourneyScanBatchDto._();

  factory AssetJourneyScanBatchDto([
    void updates(AssetJourneyScanBatchDtoBuilder b),
  ]) = _$AssetJourneyScanBatchDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetJourneyScanBatchDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyScanBatchDto> get serializer =>
      _$AssetJourneyScanBatchDtoSerializer();
}

class _$AssetJourneyScanBatchDtoSerializer
    implements PrimitiveSerializer<AssetJourneyScanBatchDto> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyScanBatchDto,
    _$AssetJourneyScanBatchDto,
  ];

  @override
  final String wireName = r'AssetJourneyScanBatchDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyScanBatchDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organizationId';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(AssetJourneyScanItemDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetJourneyScanBatchDto object, {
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
    required AssetJourneyScanBatchDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organizationId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AssetJourneyScanItemDto),
                    ]),
                  )
                  as BuiltList<AssetJourneyScanItemDto>;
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
  AssetJourneyScanBatchDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyScanBatchDtoBuilder();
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
