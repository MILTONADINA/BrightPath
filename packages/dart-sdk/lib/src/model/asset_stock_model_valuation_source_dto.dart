//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_stock_model_valuation_source_dto.g.dart';

/// AssetStockModelValuationSourceDto
///
/// Properties:
/// * [kind]
/// * [ref]
@BuiltValue()
abstract class AssetStockModelValuationSourceDto
    implements
        Built<
          AssetStockModelValuationSourceDto,
          AssetStockModelValuationSourceDtoBuilder
        > {
  @BuiltValueField(wireName: r'kind')
  String get kind;

  @BuiltValueField(wireName: r'ref')
  String get ref;

  AssetStockModelValuationSourceDto._();

  factory AssetStockModelValuationSourceDto([
    void updates(AssetStockModelValuationSourceDtoBuilder b),
  ]) = _$AssetStockModelValuationSourceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetStockModelValuationSourceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetStockModelValuationSourceDto> get serializer =>
      _$AssetStockModelValuationSourceDtoSerializer();
}

class _$AssetStockModelValuationSourceDtoSerializer
    implements PrimitiveSerializer<AssetStockModelValuationSourceDto> {
  @override
  final Iterable<Type> types = const [
    AssetStockModelValuationSourceDto,
    _$AssetStockModelValuationSourceDto,
  ];

  @override
  final String wireName = r'AssetStockModelValuationSourceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetStockModelValuationSourceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(String),
    );
    yield r'ref';
    yield serializers.serialize(
      object.ref,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetStockModelValuationSourceDto object, {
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
    required AssetStockModelValuationSourceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.kind = valueDes;
          break;
        case r'ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.ref = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetStockModelValuationSourceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetStockModelValuationSourceDtoBuilder();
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
