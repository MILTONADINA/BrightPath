//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/exchange_publication_receipt_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'provider_data_exchange_platform_catalogue_controller_publish201_response.g.dart';

/// ProviderDataExchangePlatformCatalogueControllerPublish201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class ProviderDataExchangePlatformCatalogueControllerPublish201Response
    implements
        Built<ProviderDataExchangePlatformCatalogueControllerPublish201Response,
            ProviderDataExchangePlatformCatalogueControllerPublish201ResponseBuilder> {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  ExchangePublicationReceiptDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  ProviderDataExchangePlatformCatalogueControllerPublish201Response._();

  factory ProviderDataExchangePlatformCatalogueControllerPublish201Response(
          [void updates(
              ProviderDataExchangePlatformCatalogueControllerPublish201ResponseBuilder
                  b)]) =
      _$ProviderDataExchangePlatformCatalogueControllerPublish201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
          ProviderDataExchangePlatformCatalogueControllerPublish201ResponseBuilder
              b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<
          ProviderDataExchangePlatformCatalogueControllerPublish201Response>
      get serializer =>
          _$ProviderDataExchangePlatformCatalogueControllerPublish201ResponseSerializer();
}

class _$ProviderDataExchangePlatformCatalogueControllerPublish201ResponseSerializer
    implements
        PrimitiveSerializer<
            ProviderDataExchangePlatformCatalogueControllerPublish201Response> {
  @override
  final Iterable<Type> types = const [
    ProviderDataExchangePlatformCatalogueControllerPublish201Response,
    _$ProviderDataExchangePlatformCatalogueControllerPublish201Response
  ];

  @override
  final String wireName =
      r'ProviderDataExchangePlatformCatalogueControllerPublish201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProviderDataExchangePlatformCatalogueControllerPublish201Response object, {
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
      specifiedType: const FullType(ExchangePublicationReceiptDto),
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
    ProviderDataExchangePlatformCatalogueControllerPublish201Response object, {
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
    required ProviderDataExchangePlatformCatalogueControllerPublish201ResponseBuilder
        result,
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
            specifiedType: const FullType(ExchangePublicationReceiptDto),
          ) as ExchangePublicationReceiptDto;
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
  ProviderDataExchangePlatformCatalogueControllerPublish201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        ProviderDataExchangePlatformCatalogueControllerPublish201ResponseBuilder();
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
