//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/provider_custody_reconciliation_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'integrations_country_config_controller_reconciliation200_response.g.dart';

/// IntegrationsCountryConfigControllerReconciliation200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class IntegrationsCountryConfigControllerReconciliation200Response
    implements
        Built<
          IntegrationsCountryConfigControllerReconciliation200Response,
          IntegrationsCountryConfigControllerReconciliation200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  ProviderCustodyReconciliationViewDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  IntegrationsCountryConfigControllerReconciliation200Response._();

  factory IntegrationsCountryConfigControllerReconciliation200Response([
    void updates(
      IntegrationsCountryConfigControllerReconciliation200ResponseBuilder b,
    ),
  ]) = _$IntegrationsCountryConfigControllerReconciliation200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    IntegrationsCountryConfigControllerReconciliation200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<
    IntegrationsCountryConfigControllerReconciliation200Response
  >
  get serializer =>
      _$IntegrationsCountryConfigControllerReconciliation200ResponseSerializer();
}

class _$IntegrationsCountryConfigControllerReconciliation200ResponseSerializer
    implements
        PrimitiveSerializer<
          IntegrationsCountryConfigControllerReconciliation200Response
        > {
  @override
  final Iterable<Type> types = const [
    IntegrationsCountryConfigControllerReconciliation200Response,
    _$IntegrationsCountryConfigControllerReconciliation200Response,
  ];

  @override
  final String wireName =
      r'IntegrationsCountryConfigControllerReconciliation200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IntegrationsCountryConfigControllerReconciliation200Response object, {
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
      specifiedType: const FullType(ProviderCustodyReconciliationViewDto),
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
    IntegrationsCountryConfigControllerReconciliation200Response object, {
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
    required IntegrationsCountryConfigControllerReconciliation200ResponseBuilder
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
                    specifiedType: const FullType(
                      ProviderCustodyReconciliationViewDto,
                    ),
                  )
                  as ProviderCustodyReconciliationViewDto;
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
  IntegrationsCountryConfigControllerReconciliation200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        IntegrationsCountryConfigControllerReconciliation200ResponseBuilder();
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
