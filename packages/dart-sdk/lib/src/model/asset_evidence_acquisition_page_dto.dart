//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/asset_evidence_acquisition_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_evidence_acquisition_page_dto.g.dart';

/// AssetEvidenceAcquisitionPageDto
///
/// Properties:
/// * [assetId]
/// * [items]
/// * [nextCursor]
@BuiltValue()
abstract class AssetEvidenceAcquisitionPageDto
    implements
        Built<
          AssetEvidenceAcquisitionPageDto,
          AssetEvidenceAcquisitionPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'asset_id')
  String get assetId;

  @BuiltValueField(wireName: r'items')
  BuiltList<AssetEvidenceAcquisitionDto> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  AssetEvidenceAcquisitionPageDto._();

  factory AssetEvidenceAcquisitionPageDto([
    void updates(AssetEvidenceAcquisitionPageDtoBuilder b),
  ]) = _$AssetEvidenceAcquisitionPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetEvidenceAcquisitionPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetEvidenceAcquisitionPageDto> get serializer =>
      _$AssetEvidenceAcquisitionPageDtoSerializer();
}

class _$AssetEvidenceAcquisitionPageDtoSerializer
    implements PrimitiveSerializer<AssetEvidenceAcquisitionPageDto> {
  @override
  final Iterable<Type> types = const [
    AssetEvidenceAcquisitionPageDto,
    _$AssetEvidenceAcquisitionPageDto,
  ];

  @override
  final String wireName = r'AssetEvidenceAcquisitionPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetEvidenceAcquisitionPageDto object, {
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
        FullType(AssetEvidenceAcquisitionDto),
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
    AssetEvidenceAcquisitionPageDto object, {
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
    required AssetEvidenceAcquisitionPageDtoBuilder result,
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
                      FullType(AssetEvidenceAcquisitionDto),
                    ]),
                  )
                  as BuiltList<AssetEvidenceAcquisitionDto>;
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
  AssetEvidenceAcquisitionPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetEvidenceAcquisitionPageDtoBuilder();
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
