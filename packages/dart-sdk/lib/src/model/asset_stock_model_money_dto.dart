//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_stock_model_money_dto.g.dart';

/// AssetStockModelMoneyDto
///
/// Properties:
/// * [amount]
/// * [currency]
@BuiltValue()
abstract class AssetStockModelMoneyDto
    implements Built<AssetStockModelMoneyDto, AssetStockModelMoneyDtoBuilder> {
  @BuiltValueField(wireName: r'amount')
  String? get amount;

  @BuiltValueField(wireName: r'currency')
  String? get currency;

  AssetStockModelMoneyDto._();

  factory AssetStockModelMoneyDto([
    void updates(AssetStockModelMoneyDtoBuilder b),
  ]) = _$AssetStockModelMoneyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetStockModelMoneyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetStockModelMoneyDto> get serializer =>
      _$AssetStockModelMoneyDtoSerializer();
}

class _$AssetStockModelMoneyDtoSerializer
    implements PrimitiveSerializer<AssetStockModelMoneyDto> {
  @override
  final Iterable<Type> types = const [
    AssetStockModelMoneyDto,
    _$AssetStockModelMoneyDto,
  ];

  @override
  final String wireName = r'AssetStockModelMoneyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetStockModelMoneyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'amount';
    yield object.amount == null
        ? null
        : serializers.serialize(
            object.amount,
            specifiedType: const FullType.nullable(String),
          );
    yield r'currency';
    yield object.currency == null
        ? null
        : serializers.serialize(
            object.currency,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetStockModelMoneyDto object, {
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
    required AssetStockModelMoneyDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'amount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.amount = valueDes;
          break;
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.currency = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetStockModelMoneyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetStockModelMoneyDtoBuilder();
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
