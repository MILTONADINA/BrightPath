//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/provider_data_exchange_import_controller_import_results422_response_error.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'provider_data_exchange_import_controller_import_results422_response.g.dart';

/// ProviderDataExchangeImportControllerImportResults422Response
///
/// Properties:
/// * [success]
/// * [error]
@BuiltValue()
abstract class ProviderDataExchangeImportControllerImportResults422Response
    implements
        Built<
          ProviderDataExchangeImportControllerImportResults422Response,
          ProviderDataExchangeImportControllerImportResults422ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool? get success;

  @BuiltValueField(wireName: r'error')
  ProviderDataExchangeImportControllerImportResults422ResponseError? get error;

  ProviderDataExchangeImportControllerImportResults422Response._();

  factory ProviderDataExchangeImportControllerImportResults422Response([
    void updates(
      ProviderDataExchangeImportControllerImportResults422ResponseBuilder b,
    ),
  ]) = _$ProviderDataExchangeImportControllerImportResults422Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    ProviderDataExchangeImportControllerImportResults422ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<
    ProviderDataExchangeImportControllerImportResults422Response
  >
  get serializer =>
      _$ProviderDataExchangeImportControllerImportResults422ResponseSerializer();
}

class _$ProviderDataExchangeImportControllerImportResults422ResponseSerializer
    implements
        PrimitiveSerializer<
          ProviderDataExchangeImportControllerImportResults422Response
        > {
  @override
  final Iterable<Type> types = const [
    ProviderDataExchangeImportControllerImportResults422Response,
    _$ProviderDataExchangeImportControllerImportResults422Response,
  ];

  @override
  final String wireName =
      r'ProviderDataExchangeImportControllerImportResults422Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProviderDataExchangeImportControllerImportResults422Response object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.success != null) {
      yield r'success';
      yield serializers.serialize(
        object.success,
        specifiedType: const FullType(bool),
      );
    }
    if (object.error != null) {
      yield r'error';
      yield serializers.serialize(
        object.error,
        specifiedType: const FullType(
          ProviderDataExchangeImportControllerImportResults422ResponseError,
        ),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    ProviderDataExchangeImportControllerImportResults422Response object, {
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
    required ProviderDataExchangeImportControllerImportResults422ResponseBuilder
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
        case r'error':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ProviderDataExchangeImportControllerImportResults422ResponseError,
                    ),
                  )
                  as ProviderDataExchangeImportControllerImportResults422ResponseError;
          result.error.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ProviderDataExchangeImportControllerImportResults422Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        ProviderDataExchangeImportControllerImportResults422ResponseBuilder();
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
