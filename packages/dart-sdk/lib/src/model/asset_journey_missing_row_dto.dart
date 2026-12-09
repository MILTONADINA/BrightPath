//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_missing_row_dto.g.dart';

/// AssetJourneyMissingRowDto
///
/// Properties:
/// * [id]
/// * [assetId]
/// * [fromHolderId]
/// * [createdAt]
/// * [baseCustodyVersion]
@BuiltValue()
abstract class AssetJourneyMissingRowDto
    implements
        Built<AssetJourneyMissingRowDto, AssetJourneyMissingRowDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'asset_id')
  String get assetId;

  @BuiltValueField(wireName: r'from_holder_id')
  String? get fromHolderId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'base_custody_version')
  int get baseCustodyVersion;

  AssetJourneyMissingRowDto._();

  factory AssetJourneyMissingRowDto([
    void updates(AssetJourneyMissingRowDtoBuilder b),
  ]) = _$AssetJourneyMissingRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetJourneyMissingRowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyMissingRowDto> get serializer =>
      _$AssetJourneyMissingRowDtoSerializer();
}

class _$AssetJourneyMissingRowDtoSerializer
    implements PrimitiveSerializer<AssetJourneyMissingRowDto> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyMissingRowDto,
    _$AssetJourneyMissingRowDto,
  ];

  @override
  final String wireName = r'AssetJourneyMissingRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyMissingRowDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'asset_id';
    yield serializers.serialize(
      object.assetId,
      specifiedType: const FullType(String),
    );
    yield r'from_holder_id';
    yield object.fromHolderId == null
        ? null
        : serializers.serialize(
            object.fromHolderId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'base_custody_version';
    yield serializers.serialize(
      object.baseCustodyVersion,
      specifiedType: const FullType(int),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetJourneyMissingRowDto object, {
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
    required AssetJourneyMissingRowDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'asset_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assetId = valueDes;
          break;
        case r'from_holder_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.fromHolderId = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        case r'base_custody_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.baseCustodyVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetJourneyMissingRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyMissingRowDtoBuilder();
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
