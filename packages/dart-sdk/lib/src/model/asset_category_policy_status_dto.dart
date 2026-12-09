//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_category_policy_status_dto.g.dart';

/// AssetCategoryPolicyStatusDto
///
/// Properties:
/// * [categoryId]
/// * [assetClassCode]
/// * [classEnabled] - Whether the asset class is enabled
/// * [requiredFields]
/// * [missing]
/// * [operable] - True only when the class is enabled and nothing is missing
@BuiltValue()
abstract class AssetCategoryPolicyStatusDto
    implements
        Built<
          AssetCategoryPolicyStatusDto,
          AssetCategoryPolicyStatusDtoBuilder
        > {
  @BuiltValueField(wireName: r'category_id')
  String get categoryId;

  @BuiltValueField(wireName: r'asset_class_code')
  String? get assetClassCode;

  /// Whether the asset class is enabled
  @BuiltValueField(wireName: r'class_enabled')
  bool get classEnabled;

  @BuiltValueField(wireName: r'required_fields')
  BuiltList<String> get requiredFields;

  @BuiltValueField(wireName: r'missing')
  BuiltList<String> get missing;

  /// True only when the class is enabled and nothing is missing
  @BuiltValueField(wireName: r'operable')
  bool get operable;

  AssetCategoryPolicyStatusDto._();

  factory AssetCategoryPolicyStatusDto([
    void updates(AssetCategoryPolicyStatusDtoBuilder b),
  ]) = _$AssetCategoryPolicyStatusDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetCategoryPolicyStatusDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetCategoryPolicyStatusDto> get serializer =>
      _$AssetCategoryPolicyStatusDtoSerializer();
}

class _$AssetCategoryPolicyStatusDtoSerializer
    implements PrimitiveSerializer<AssetCategoryPolicyStatusDto> {
  @override
  final Iterable<Type> types = const [
    AssetCategoryPolicyStatusDto,
    _$AssetCategoryPolicyStatusDto,
  ];

  @override
  final String wireName = r'AssetCategoryPolicyStatusDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetCategoryPolicyStatusDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'category_id';
    yield serializers.serialize(
      object.categoryId,
      specifiedType: const FullType(String),
    );
    yield r'asset_class_code';
    yield object.assetClassCode == null
        ? null
        : serializers.serialize(
            object.assetClassCode,
            specifiedType: const FullType.nullable(String),
          );
    yield r'class_enabled';
    yield serializers.serialize(
      object.classEnabled,
      specifiedType: const FullType(bool),
    );
    yield r'required_fields';
    yield serializers.serialize(
      object.requiredFields,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'missing';
    yield serializers.serialize(
      object.missing,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'operable';
    yield serializers.serialize(
      object.operable,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetCategoryPolicyStatusDto object, {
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
    required AssetCategoryPolicyStatusDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'category_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.categoryId = valueDes;
          break;
        case r'asset_class_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.assetClassCode = valueDes;
          break;
        case r'class_enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.classEnabled = valueDes;
          break;
        case r'required_fields':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.requiredFields.replace(valueDes);
          break;
        case r'missing':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.missing.replace(valueDes);
          break;
        case r'operable':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.operable = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetCategoryPolicyStatusDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetCategoryPolicyStatusDtoBuilder();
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
