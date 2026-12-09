//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/asset_stock_model_valuation_source_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_stock_model_valuation_dto.g.dart';

/// AssetStockModelValuationDto
///
/// Properties:
/// * [amount]
/// * [currency]
/// * [policyVersion]
/// * [sources]
@BuiltValue()
abstract class AssetStockModelValuationDto
    implements
        Built<AssetStockModelValuationDto, AssetStockModelValuationDtoBuilder> {
  @BuiltValueField(wireName: r'amount')
  String get amount;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'policyVersion')
  String get policyVersion;

  @BuiltValueField(wireName: r'sources')
  BuiltList<AssetStockModelValuationSourceDto> get sources;

  AssetStockModelValuationDto._();

  factory AssetStockModelValuationDto([
    void updates(AssetStockModelValuationDtoBuilder b),
  ]) = _$AssetStockModelValuationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetStockModelValuationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetStockModelValuationDto> get serializer =>
      _$AssetStockModelValuationDtoSerializer();
}

class _$AssetStockModelValuationDtoSerializer
    implements PrimitiveSerializer<AssetStockModelValuationDto> {
  @override
  final Iterable<Type> types = const [
    AssetStockModelValuationDto,
    _$AssetStockModelValuationDto,
  ];

  @override
  final String wireName = r'AssetStockModelValuationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetStockModelValuationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'amount';
    yield serializers.serialize(
      object.amount,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'policyVersion';
    yield serializers.serialize(
      object.policyVersion,
      specifiedType: const FullType(String),
    );
    yield r'sources';
    yield serializers.serialize(
      object.sources,
      specifiedType: const FullType(BuiltList, [
        FullType(AssetStockModelValuationSourceDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetStockModelValuationDto object, {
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
    required AssetStockModelValuationDtoBuilder result,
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
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.amount = valueDes;
          break;
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currency = valueDes;
          break;
        case r'policyVersion':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.policyVersion = valueDes;
          break;
        case r'sources':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AssetStockModelValuationSourceDto),
                    ]),
                  )
                  as BuiltList<AssetStockModelValuationSourceDto>;
          result.sources.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetStockModelValuationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetStockModelValuationDtoBuilder();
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
