//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/asset_category_policy_status_dto.dart';
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_categories_controller_get_category_policy_status200_response.g.dart';

/// AssetCategoriesControllerGetCategoryPolicyStatus200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class AssetCategoriesControllerGetCategoryPolicyStatus200Response
    implements
        Built<
          AssetCategoriesControllerGetCategoryPolicyStatus200Response,
          AssetCategoriesControllerGetCategoryPolicyStatus200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  AssetCategoryPolicyStatusDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  AssetCategoriesControllerGetCategoryPolicyStatus200Response._();

  factory AssetCategoriesControllerGetCategoryPolicyStatus200Response([
    void updates(
      AssetCategoriesControllerGetCategoryPolicyStatus200ResponseBuilder b,
    ),
  ]) = _$AssetCategoriesControllerGetCategoryPolicyStatus200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    AssetCategoriesControllerGetCategoryPolicyStatus200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetCategoriesControllerGetCategoryPolicyStatus200Response>
  get serializer =>
      _$AssetCategoriesControllerGetCategoryPolicyStatus200ResponseSerializer();
}

class _$AssetCategoriesControllerGetCategoryPolicyStatus200ResponseSerializer
    implements
        PrimitiveSerializer<
          AssetCategoriesControllerGetCategoryPolicyStatus200Response
        > {
  @override
  final Iterable<Type> types = const [
    AssetCategoriesControllerGetCategoryPolicyStatus200Response,
    _$AssetCategoriesControllerGetCategoryPolicyStatus200Response,
  ];

  @override
  final String wireName =
      r'AssetCategoriesControllerGetCategoryPolicyStatus200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetCategoriesControllerGetCategoryPolicyStatus200Response object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'success';
    yield serializers.serialize(
      object.success,
      specifiedType: const FullType(bool),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(AssetCategoryPolicyStatusDto),
    );
    if (object.message != null) {
      yield r'message';
      yield serializers.serialize(
        object.message,
        specifiedType: const FullType(String),
      );
    }
    if (object.meta != null) {
      yield r'meta';
      yield serializers.serialize(
        object.meta,
        specifiedType: const FullType(BrightPathResponseMeta),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetCategoriesControllerGetCategoryPolicyStatus200Response object, {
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
    required AssetCategoriesControllerGetCategoryPolicyStatus200ResponseBuilder
    result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'success':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.success = valueDes;
          break;
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(AssetCategoryPolicyStatusDto),
                  )
                  as AssetCategoryPolicyStatusDto;
          result.data.replace(valueDes);
          break;
        case r'message':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.message = valueDes;
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BrightPathResponseMeta),
                  )
                  as BrightPathResponseMeta;
          result.meta.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetCategoriesControllerGetCategoryPolicyStatus200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        AssetCategoriesControllerGetCategoryPolicyStatus200ResponseBuilder();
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
