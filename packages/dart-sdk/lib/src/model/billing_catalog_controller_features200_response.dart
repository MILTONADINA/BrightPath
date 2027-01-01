//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/billing_catalog_feature_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'billing_catalog_controller_features200_response.g.dart';

/// BillingCatalogControllerFeatures200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class BillingCatalogControllerFeatures200Response
    implements
        Built<BillingCatalogControllerFeatures200Response,
            BillingCatalogControllerFeatures200ResponseBuilder> {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  BuiltList<BillingCatalogFeatureDto> get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  BillingCatalogControllerFeatures200Response._();

  factory BillingCatalogControllerFeatures200Response(
          [void updates(
              BillingCatalogControllerFeatures200ResponseBuilder b)]) =
      _$BillingCatalogControllerFeatures200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BillingCatalogControllerFeatures200ResponseBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BillingCatalogControllerFeatures200Response>
      get serializer =>
          _$BillingCatalogControllerFeatures200ResponseSerializer();
}

class _$BillingCatalogControllerFeatures200ResponseSerializer
    implements
        PrimitiveSerializer<BillingCatalogControllerFeatures200Response> {
  @override
  final Iterable<Type> types = const [
    BillingCatalogControllerFeatures200Response,
    _$BillingCatalogControllerFeatures200Response
  ];

  @override
  final String wireName = r'BillingCatalogControllerFeatures200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BillingCatalogControllerFeatures200Response object, {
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
      specifiedType:
          const FullType(BuiltList, [FullType(BillingCatalogFeatureDto)]),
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
    BillingCatalogControllerFeatures200Response object, {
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
    required BillingCatalogControllerFeatures200ResponseBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'success':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.success = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(BillingCatalogFeatureDto)]),
          ) as BuiltList<BillingCatalogFeatureDto>;
          result.data.replace(valueDes);
          break;
        case r'message':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.message = valueDes;
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BrightPathResponseMeta),
          ) as BrightPathResponseMeta;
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
  BillingCatalogControllerFeatures200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BillingCatalogControllerFeatures200ResponseBuilder();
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
