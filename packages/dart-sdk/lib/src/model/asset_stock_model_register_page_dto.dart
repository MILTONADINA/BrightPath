//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/asset_stock_model_completeness_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/asset_stock_model_register_row_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_stock_model_register_page_dto.g.dart';

/// AssetStockModelRegisterPageDto
///
/// Properties:
/// * [items]
/// * [nextCursor]
/// * [completeness]
@BuiltValue()
abstract class AssetStockModelRegisterPageDto
    implements
        Built<
          AssetStockModelRegisterPageDto,
          AssetStockModelRegisterPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'items')
  BuiltList<AssetStockModelRegisterRowDto> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'completeness')
  AssetStockModelCompletenessDto get completeness;

  AssetStockModelRegisterPageDto._();

  factory AssetStockModelRegisterPageDto([
    void updates(AssetStockModelRegisterPageDtoBuilder b),
  ]) = _$AssetStockModelRegisterPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetStockModelRegisterPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetStockModelRegisterPageDto> get serializer =>
      _$AssetStockModelRegisterPageDtoSerializer();
}

class _$AssetStockModelRegisterPageDtoSerializer
    implements PrimitiveSerializer<AssetStockModelRegisterPageDto> {
  @override
  final Iterable<Type> types = const [
    AssetStockModelRegisterPageDto,
    _$AssetStockModelRegisterPageDto,
  ];

  @override
  final String wireName = r'AssetStockModelRegisterPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetStockModelRegisterPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(AssetStockModelRegisterRowDto),
      ]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'completeness';
    yield serializers.serialize(
      object.completeness,
      specifiedType: const FullType(AssetStockModelCompletenessDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetStockModelRegisterPageDto object, {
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
    required AssetStockModelRegisterPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AssetStockModelRegisterRowDto),
                    ]),
                  )
                  as BuiltList<AssetStockModelRegisterRowDto>;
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
        case r'completeness':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AssetStockModelCompletenessDto,
                    ),
                  )
                  as AssetStockModelCompletenessDto;
          result.completeness.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetStockModelRegisterPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetStockModelRegisterPageDtoBuilder();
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
