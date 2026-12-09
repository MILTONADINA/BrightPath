//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/provider_data_exchange_import_controller_import_results409_response_error.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'provider_data_exchange_import_controller_import_results409_response.g.dart';

/// ProviderDataExchangeImportControllerImportResults409Response
///
/// Properties:
/// * [success]
/// * [error]
@BuiltValue()
abstract class ProviderDataExchangeImportControllerImportResults409Response
    implements
        Built<
          ProviderDataExchangeImportControllerImportResults409Response,
          ProviderDataExchangeImportControllerImportResults409ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool? get success;

  @BuiltValueField(wireName: r'error')
  ProviderDataExchangeImportControllerImportResults409ResponseError? get error;

  ProviderDataExchangeImportControllerImportResults409Response._();

  factory ProviderDataExchangeImportControllerImportResults409Response([
    void updates(
      ProviderDataExchangeImportControllerImportResults409ResponseBuilder b,
    ),
  ]) = _$ProviderDataExchangeImportControllerImportResults409Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    ProviderDataExchangeImportControllerImportResults409ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<
    ProviderDataExchangeImportControllerImportResults409Response
  >
  get serializer =>
      _$ProviderDataExchangeImportControllerImportResults409ResponseSerializer();
}

class _$ProviderDataExchangeImportControllerImportResults409ResponseSerializer
    implements
        PrimitiveSerializer<
          ProviderDataExchangeImportControllerImportResults409Response
        > {
  @override
  final Iterable<Type> types = const [
    ProviderDataExchangeImportControllerImportResults409Response,
    _$ProviderDataExchangeImportControllerImportResults409Response,
  ];

  @override
  final String wireName =
      r'ProviderDataExchangeImportControllerImportResults409Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProviderDataExchangeImportControllerImportResults409Response object, {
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
          ProviderDataExchangeImportControllerImportResults409ResponseError,
        ),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    ProviderDataExchangeImportControllerImportResults409Response object, {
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
    required ProviderDataExchangeImportControllerImportResults409ResponseBuilder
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
                      ProviderDataExchangeImportControllerImportResults409ResponseError,
                    ),
                  )
                  as ProviderDataExchangeImportControllerImportResults409ResponseError;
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
  ProviderDataExchangeImportControllerImportResults409Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        ProviderDataExchangeImportControllerImportResults409ResponseBuilder();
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
