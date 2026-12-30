//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/exchange_decision_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'provider_data_exchange_platform_catalogue_controller_decide201_response.g.dart';

/// ProviderDataExchangePlatformCatalogueControllerDecide201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class ProviderDataExchangePlatformCatalogueControllerDecide201Response
    implements
        Built<ProviderDataExchangePlatformCatalogueControllerDecide201Response,
            ProviderDataExchangePlatformCatalogueControllerDecide201ResponseBuilder> {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  ExchangeDecisionViewDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  ProviderDataExchangePlatformCatalogueControllerDecide201Response._();

  factory ProviderDataExchangePlatformCatalogueControllerDecide201Response(
          [void updates(
              ProviderDataExchangePlatformCatalogueControllerDecide201ResponseBuilder
                  b)]) =
      _$ProviderDataExchangePlatformCatalogueControllerDecide201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
          ProviderDataExchangePlatformCatalogueControllerDecide201ResponseBuilder
              b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<
          ProviderDataExchangePlatformCatalogueControllerDecide201Response>
      get serializer =>
          _$ProviderDataExchangePlatformCatalogueControllerDecide201ResponseSerializer();
}

class _$ProviderDataExchangePlatformCatalogueControllerDecide201ResponseSerializer
    implements
        PrimitiveSerializer<
            ProviderDataExchangePlatformCatalogueControllerDecide201Response> {
  @override
  final Iterable<Type> types = const [
    ProviderDataExchangePlatformCatalogueControllerDecide201Response,
    _$ProviderDataExchangePlatformCatalogueControllerDecide201Response
  ];

  @override
  final String wireName =
      r'ProviderDataExchangePlatformCatalogueControllerDecide201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProviderDataExchangePlatformCatalogueControllerDecide201Response object, {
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
      specifiedType: const FullType(ExchangeDecisionViewDto),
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
    ProviderDataExchangePlatformCatalogueControllerDecide201Response object, {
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
    required ProviderDataExchangePlatformCatalogueControllerDecide201ResponseBuilder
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
            specifiedType: const FullType(ExchangeDecisionViewDto),
          ) as ExchangeDecisionViewDto;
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
  ProviderDataExchangePlatformCatalogueControllerDecide201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        ProviderDataExchangePlatformCatalogueControllerDecide201ResponseBuilder();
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
