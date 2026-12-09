//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_scan_item_dto.g.dart';

/// AssetJourneyScanItemDto
///
/// Properties:
/// * [schemaVersion]
/// * [principalId] - Capturing principal
/// * [deviceId]
/// * [deviceSequence]
/// * [assetId]
/// * [identityHint] - Barcode or tag: an identity hint only
/// * [baseVersion] - Custody version seen at capture
/// * [quantity]
/// * [unit]
/// * [capturedAt]
@BuiltValue()
abstract class AssetJourneyScanItemDto
    implements Built<AssetJourneyScanItemDto, AssetJourneyScanItemDtoBuilder> {
  @BuiltValueField(wireName: r'schemaVersion')
  num get schemaVersion;

  /// Capturing principal
  @BuiltValueField(wireName: r'principalId')
  String get principalId;

  @BuiltValueField(wireName: r'deviceId')
  String get deviceId;

  @BuiltValueField(wireName: r'deviceSequence')
  num get deviceSequence;

  @BuiltValueField(wireName: r'assetId')
  String? get assetId;

  /// Barcode or tag: an identity hint only
  @BuiltValueField(wireName: r'identityHint')
  String get identityHint;

  /// Custody version seen at capture
  @BuiltValueField(wireName: r'baseVersion')
  num get baseVersion;

  @BuiltValueField(wireName: r'quantity')
  String get quantity;

  @BuiltValueField(wireName: r'unit')
  String get unit;

  @BuiltValueField(wireName: r'capturedAt')
  DateTime get capturedAt;

  AssetJourneyScanItemDto._();

  factory AssetJourneyScanItemDto([
    void updates(AssetJourneyScanItemDtoBuilder b),
  ]) = _$AssetJourneyScanItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetJourneyScanItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyScanItemDto> get serializer =>
      _$AssetJourneyScanItemDtoSerializer();
}

class _$AssetJourneyScanItemDtoSerializer
    implements PrimitiveSerializer<AssetJourneyScanItemDto> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyScanItemDto,
    _$AssetJourneyScanItemDto,
  ];

  @override
  final String wireName = r'AssetJourneyScanItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyScanItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'schemaVersion';
    yield serializers.serialize(
      object.schemaVersion,
      specifiedType: const FullType(num),
    );
    yield r'principalId';
    yield serializers.serialize(
      object.principalId,
      specifiedType: const FullType(String),
    );
    yield r'deviceId';
    yield serializers.serialize(
      object.deviceId,
      specifiedType: const FullType(String),
    );
    yield r'deviceSequence';
    yield serializers.serialize(
      object.deviceSequence,
      specifiedType: const FullType(num),
    );
    if (object.assetId != null) {
      yield r'assetId';
      yield serializers.serialize(
        object.assetId,
        specifiedType: const FullType(String),
      );
    }
    yield r'identityHint';
    yield serializers.serialize(
      object.identityHint,
      specifiedType: const FullType(String),
    );
    yield r'baseVersion';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    yield r'quantity';
    yield serializers.serialize(
      object.quantity,
      specifiedType: const FullType(String),
    );
    yield r'unit';
    yield serializers.serialize(
      object.unit,
      specifiedType: const FullType(String),
    );
    yield r'capturedAt';
    yield serializers.serialize(
      object.capturedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetJourneyScanItemDto object, {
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
    required AssetJourneyScanItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'schemaVersion':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.schemaVersion = valueDes;
          break;
        case r'principalId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.principalId = valueDes;
          break;
        case r'deviceId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.deviceId = valueDes;
          break;
        case r'deviceSequence':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.deviceSequence = valueDes;
          break;
        case r'assetId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assetId = valueDes;
          break;
        case r'identityHint':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.identityHint = valueDes;
          break;
        case r'baseVersion':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
          break;
        case r'quantity':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.quantity = valueDes;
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
        case r'capturedAt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.capturedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetJourneyScanItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyScanItemDtoBuilder();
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
