//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_stock_completeness_dto.g.dart';

/// AssetJourneyStockCompletenessDto
///
/// Properties:
/// * [lotGroupsTruncated] - The per-page lot group bound was reached
/// * [variancesTruncated] - The per-page variance bound was reached
/// * [notCatalogued] - Stock dimensions with no catalogue yet (not reported)
/// * [sourceVersion]
@BuiltValue()
abstract class AssetJourneyStockCompletenessDto
    implements
        Built<AssetJourneyStockCompletenessDto,
            AssetJourneyStockCompletenessDtoBuilder> {
  /// The per-page lot group bound was reached
  @BuiltValueField(wireName: r'lotGroupsTruncated')
  bool get lotGroupsTruncated;

  /// The per-page variance bound was reached
  @BuiltValueField(wireName: r'variancesTruncated')
  bool get variancesTruncated;

  /// Stock dimensions with no catalogue yet (not reported)
  @BuiltValueField(wireName: r'notCatalogued')
  BuiltList<String> get notCatalogued;

  @BuiltValueField(wireName: r'sourceVersion')
  String get sourceVersion;

  AssetJourneyStockCompletenessDto._();

  factory AssetJourneyStockCompletenessDto(
          [void updates(AssetJourneyStockCompletenessDtoBuilder b)]) =
      _$AssetJourneyStockCompletenessDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetJourneyStockCompletenessDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyStockCompletenessDto> get serializer =>
      _$AssetJourneyStockCompletenessDtoSerializer();
}

class _$AssetJourneyStockCompletenessDtoSerializer
    implements PrimitiveSerializer<AssetJourneyStockCompletenessDto> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyStockCompletenessDto,
    _$AssetJourneyStockCompletenessDto
  ];

  @override
  final String wireName = r'AssetJourneyStockCompletenessDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyStockCompletenessDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'lotGroupsTruncated';
    yield serializers.serialize(
      object.lotGroupsTruncated,
      specifiedType: const FullType(bool),
    );
    yield r'variancesTruncated';
    yield serializers.serialize(
      object.variancesTruncated,
      specifiedType: const FullType(bool),
    );
    yield r'notCatalogued';
    yield serializers.serialize(
      object.notCatalogued,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'sourceVersion';
    yield serializers.serialize(
      object.sourceVersion,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetJourneyStockCompletenessDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required AssetJourneyStockCompletenessDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'lotGroupsTruncated':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.lotGroupsTruncated = valueDes;
          break;
        case r'variancesTruncated':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.variancesTruncated = valueDes;
          break;
        case r'notCatalogued':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.notCatalogued.replace(valueDes);
          break;
        case r'sourceVersion':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.sourceVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetJourneyStockCompletenessDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyStockCompletenessDtoBuilder();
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
