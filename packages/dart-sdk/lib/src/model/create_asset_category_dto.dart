//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_asset_category_dto.g.dart';

/// CreateAssetCategoryDto
///
/// Properties:
/// * [categoryName] - Category name
/// * [description] - Category description
@BuiltValue()
abstract class CreateAssetCategoryDto
    implements Built<CreateAssetCategoryDto, CreateAssetCategoryDtoBuilder> {
  /// Category name
  @BuiltValueField(wireName: r'category_name')
  String get categoryName;

  /// Category description
  @BuiltValueField(wireName: r'description')
  String? get description;

  CreateAssetCategoryDto._();

  factory CreateAssetCategoryDto([
    void updates(CreateAssetCategoryDtoBuilder b),
  ]) = _$CreateAssetCategoryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateAssetCategoryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateAssetCategoryDto> get serializer =>
      _$CreateAssetCategoryDtoSerializer();
}

class _$CreateAssetCategoryDtoSerializer
    implements PrimitiveSerializer<CreateAssetCategoryDto> {
  @override
  final Iterable<Type> types = const [
    CreateAssetCategoryDto,
    _$CreateAssetCategoryDto,
  ];

  @override
  final String wireName = r'CreateAssetCategoryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateAssetCategoryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'category_name';
    yield serializers.serialize(
      object.categoryName,
      specifiedType: const FullType(String),
    );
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
    CreateAssetCategoryDto object, {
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
    required CreateAssetCategoryDtoBuilder result,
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
  CreateAssetCategoryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateAssetCategoryDtoBuilder();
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
