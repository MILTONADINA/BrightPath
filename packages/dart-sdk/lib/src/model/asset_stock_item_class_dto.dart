//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_stock_item_class_dto.g.dart';

/// AssetStockItemClassDto
///
/// Properties:
/// * [classCode]
@BuiltValue()
abstract class AssetStockItemClassDto
    implements Built<AssetStockItemClassDto, AssetStockItemClassDtoBuilder> {
  @BuiltValueField(wireName: r'classCode')
  AssetStockItemClassDtoClassCodeEnum get classCode;
  // enum classCodeEnum {  ORDINARY_FURNITURE,  MEDICAL,  LABORATORY,  FOOD,  HAZARDOUS,  };

  AssetStockItemClassDto._();

  factory AssetStockItemClassDto([
    void updates(AssetStockItemClassDtoBuilder b),
  ]) = _$AssetStockItemClassDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetStockItemClassDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetStockItemClassDto> get serializer =>
      _$AssetStockItemClassDtoSerializer();
}

class _$AssetStockItemClassDtoSerializer
    implements PrimitiveSerializer<AssetStockItemClassDto> {
  @override
  final Iterable<Type> types = const [
    AssetStockItemClassDto,
    _$AssetStockItemClassDto,
  ];

  @override
  final String wireName = r'AssetStockItemClassDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetStockItemClassDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'classCode';
    yield serializers.serialize(
      object.classCode,
      specifiedType: const FullType(AssetStockItemClassDtoClassCodeEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetStockItemClassDto object, {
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
    required AssetStockItemClassDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'classCode':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AssetStockItemClassDtoClassCodeEnum,
                    ),
                  )
                  as AssetStockItemClassDtoClassCodeEnum;
          result.classCode = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetStockItemClassDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetStockItemClassDtoBuilder();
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

class AssetStockItemClassDtoClassCodeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ORDINARY_FURNITURE')
  static const AssetStockItemClassDtoClassCodeEnum ORDINARY_FURNITURE =
      _$assetStockItemClassDtoClassCodeEnum_ORDINARY_FURNITURE;
  @BuiltValueEnumConst(wireName: r'MEDICAL')
  static const AssetStockItemClassDtoClassCodeEnum MEDICAL =
      _$assetStockItemClassDtoClassCodeEnum_MEDICAL;
  @BuiltValueEnumConst(wireName: r'LABORATORY')
  static const AssetStockItemClassDtoClassCodeEnum LABORATORY =
      _$assetStockItemClassDtoClassCodeEnum_LABORATORY;
  @BuiltValueEnumConst(wireName: r'FOOD')
  static const AssetStockItemClassDtoClassCodeEnum FOOD =
      _$assetStockItemClassDtoClassCodeEnum_FOOD;
  @BuiltValueEnumConst(wireName: r'HAZARDOUS')
  static const AssetStockItemClassDtoClassCodeEnum HAZARDOUS =
      _$assetStockItemClassDtoClassCodeEnum_HAZARDOUS;

  static Serializer<AssetStockItemClassDtoClassCodeEnum> get serializer =>
      _$assetStockItemClassDtoClassCodeEnumSerializer;

  const AssetStockItemClassDtoClassCodeEnum._(String name) : super(name);

  static BuiltSet<AssetStockItemClassDtoClassCodeEnum> get values =>
      _$assetStockItemClassDtoClassCodeEnumValues;
  static AssetStockItemClassDtoClassCodeEnum valueOf(String name) =>
      _$assetStockItemClassDtoClassCodeEnumValueOf(name);
}
