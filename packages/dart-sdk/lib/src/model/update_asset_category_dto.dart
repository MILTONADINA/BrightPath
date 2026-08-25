//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_asset_category_dto.g.dart';

/// UpdateAssetCategoryDto
///
/// Properties:
/// * [categoryName] - Category name
/// * [description] - Category description
@BuiltValue()
abstract class UpdateAssetCategoryDto
    implements Built<UpdateAssetCategoryDto, UpdateAssetCategoryDtoBuilder> {
  /// Category name
  @BuiltValueField(wireName: r'category_name')
  String? get categoryName;

  /// Category description
  @BuiltValueField(wireName: r'description')
  String? get description;

  UpdateAssetCategoryDto._();

  factory UpdateAssetCategoryDto([
    void updates(UpdateAssetCategoryDtoBuilder b),
  ]) = _$UpdateAssetCategoryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateAssetCategoryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateAssetCategoryDto> get serializer =>
      _$UpdateAssetCategoryDtoSerializer();
}

class _$UpdateAssetCategoryDtoSerializer
    implements PrimitiveSerializer<UpdateAssetCategoryDto> {
  @override
  final Iterable<Type> types = const [
    UpdateAssetCategoryDto,
    _$UpdateAssetCategoryDto,
  ];

  @override
  final String wireName = r'UpdateAssetCategoryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateAssetCategoryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.categoryName != null) {
      yield r'category_name';
      yield serializers.serialize(
        object.categoryName,
        specifiedType: const FullType(String),
      );
    }
    if (object.description != null) {
      yield r'description';
      yield serializers.serialize(
        object.description,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateAssetCategoryDto object, {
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
    required UpdateAssetCategoryDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'category_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.categoryName = valueDes;
          break;
        case r'description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.description = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateAssetCategoryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateAssetCategoryDtoBuilder();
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
