//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_stock_open_variances_dto.g.dart';

/// AssetJourneyStockOpenVariancesDto
///
/// Properties:
/// * [count]
/// * [quantity] - Exact decimal
@BuiltValue()
abstract class AssetJourneyStockOpenVariancesDto
    implements
        Built<AssetJourneyStockOpenVariancesDto,
            AssetJourneyStockOpenVariancesDtoBuilder> {
  @BuiltValueField(wireName: r'count')
  int get count;

  /// Exact decimal
  @BuiltValueField(wireName: r'quantity')
  String get quantity;

  AssetJourneyStockOpenVariancesDto._();

  factory AssetJourneyStockOpenVariancesDto(
          [void updates(AssetJourneyStockOpenVariancesDtoBuilder b)]) =
      _$AssetJourneyStockOpenVariancesDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetJourneyStockOpenVariancesDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyStockOpenVariancesDto> get serializer =>
      _$AssetJourneyStockOpenVariancesDtoSerializer();
}

class _$AssetJourneyStockOpenVariancesDtoSerializer
    implements PrimitiveSerializer<AssetJourneyStockOpenVariancesDto> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyStockOpenVariancesDto,
    _$AssetJourneyStockOpenVariancesDto
  ];

  @override
  final String wireName = r'AssetJourneyStockOpenVariancesDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyStockOpenVariancesDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'count';
    yield serializers.serialize(
      object.count,
      specifiedType: const FullType(int),
    );
    yield r'quantity';
    yield serializers.serialize(
      object.quantity,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetJourneyStockOpenVariancesDto object, {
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
    required AssetJourneyStockOpenVariancesDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'count':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.count = valueDes;
          break;
        case r'quantity':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.quantity = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetJourneyStockOpenVariancesDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyStockOpenVariancesDtoBuilder();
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
