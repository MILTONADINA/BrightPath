//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/catalogue_decision_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'provider_contract_sources_controller_decide201_response.g.dart';

/// ProviderContractSourcesControllerDecide201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class ProviderContractSourcesControllerDecide201Response
    implements
        Built<ProviderContractSourcesControllerDecide201Response,
            ProviderContractSourcesControllerDecide201ResponseBuilder> {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  CatalogueDecisionViewDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  ProviderContractSourcesControllerDecide201Response._();

  factory ProviderContractSourcesControllerDecide201Response(
          [void updates(
              ProviderContractSourcesControllerDecide201ResponseBuilder b)]) =
      _$ProviderContractSourcesControllerDecide201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
          ProviderContractSourcesControllerDecide201ResponseBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProviderContractSourcesControllerDecide201Response>
      get serializer =>
          _$ProviderContractSourcesControllerDecide201ResponseSerializer();
}

class _$ProviderContractSourcesControllerDecide201ResponseSerializer
    implements
        PrimitiveSerializer<
            ProviderContractSourcesControllerDecide201Response> {
  @override
  final Iterable<Type> types = const [
    ProviderContractSourcesControllerDecide201Response,
    _$ProviderContractSourcesControllerDecide201Response
  ];

  @override
  final String wireName = r'ProviderContractSourcesControllerDecide201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProviderContractSourcesControllerDecide201Response object, {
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
      specifiedType: const FullType(CatalogueDecisionViewDto),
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
    ProviderContractSourcesControllerDecide201Response object, {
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
    required ProviderContractSourcesControllerDecide201ResponseBuilder result,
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
            specifiedType: const FullType(CatalogueDecisionViewDto),
          ) as CatalogueDecisionViewDto;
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
  ProviderContractSourcesControllerDecide201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProviderContractSourcesControllerDecide201ResponseBuilder();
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
