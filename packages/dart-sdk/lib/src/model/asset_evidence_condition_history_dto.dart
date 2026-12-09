//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/asset_evidence_condition_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_evidence_condition_history_dto.g.dart';

/// AssetEvidenceConditionHistoryDto
///
/// Properties:
/// * [assetId]
/// * [currentVersion] - Latest version (0 when none); send it as baseVersion
/// * [items] - Newest version first
/// * [nextCursor]
@BuiltValue()
abstract class AssetEvidenceConditionHistoryDto
    implements
        Built<
          AssetEvidenceConditionHistoryDto,
          AssetEvidenceConditionHistoryDtoBuilder
        > {
  @BuiltValueField(wireName: r'asset_id')
  String get assetId;

  /// Latest version (0 when none); send it as baseVersion
  @BuiltValueField(wireName: r'current_version')
  num get currentVersion;

  /// Newest version first
  @BuiltValueField(wireName: r'items')
  BuiltList<AssetEvidenceConditionDto> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  AssetEvidenceConditionHistoryDto._();

  factory AssetEvidenceConditionHistoryDto([
    void updates(AssetEvidenceConditionHistoryDtoBuilder b),
  ]) = _$AssetEvidenceConditionHistoryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetEvidenceConditionHistoryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetEvidenceConditionHistoryDto> get serializer =>
      _$AssetEvidenceConditionHistoryDtoSerializer();
}

class _$AssetEvidenceConditionHistoryDtoSerializer
    implements PrimitiveSerializer<AssetEvidenceConditionHistoryDto> {
  @override
  final Iterable<Type> types = const [
    AssetEvidenceConditionHistoryDto,
    _$AssetEvidenceConditionHistoryDto,
  ];

  @override
  final String wireName = r'AssetEvidenceConditionHistoryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetEvidenceConditionHistoryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'asset_id';
    yield serializers.serialize(
      object.assetId,
      specifiedType: const FullType(String),
    );
    yield r'current_version';
    yield serializers.serialize(
      object.currentVersion,
      specifiedType: const FullType(num),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(AssetEvidenceConditionDto),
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
    AssetEvidenceConditionHistoryDto object, {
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
    required AssetEvidenceConditionHistoryDtoBuilder result,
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
        case r'current_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.currentVersion = valueDes;
          break;
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AssetEvidenceConditionDto),
                    ]),
                  )
                  as BuiltList<AssetEvidenceConditionDto>;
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
  AssetEvidenceConditionHistoryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetEvidenceConditionHistoryDtoBuilder();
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
