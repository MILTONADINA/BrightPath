//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/provider_data_exchange_import_refusal_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'provider_data_exchange_import_controller_import_results422_response_error.g.dart';

/// ProviderDataExchangeImportControllerImportResults422ResponseError
///
/// Properties:
/// * [code]
/// * [message]
/// * [details]
@BuiltValue()
abstract class ProviderDataExchangeImportControllerImportResults422ResponseError
    implements
        Built<
          ProviderDataExchangeImportControllerImportResults422ResponseError,
          ProviderDataExchangeImportControllerImportResults422ResponseErrorBuilder
        > {
  @BuiltValueField(wireName: r'code')
  String? get code;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'details')
  ProviderDataExchangeImportRefusalDto? get details;

  ProviderDataExchangeImportControllerImportResults422ResponseError._();

  factory ProviderDataExchangeImportControllerImportResults422ResponseError([
    void updates(
      ProviderDataExchangeImportControllerImportResults422ResponseErrorBuilder
      b,
    ),
  ]) = _$ProviderDataExchangeImportControllerImportResults422ResponseError;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    ProviderDataExchangeImportControllerImportResults422ResponseErrorBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<
    ProviderDataExchangeImportControllerImportResults422ResponseError
  >
  get serializer =>
      _$ProviderDataExchangeImportControllerImportResults422ResponseErrorSerializer();
}

class _$ProviderDataExchangeImportControllerImportResults422ResponseErrorSerializer
    implements
        PrimitiveSerializer<
          ProviderDataExchangeImportControllerImportResults422ResponseError
        > {
  @override
  final Iterable<Type> types = const [
    ProviderDataExchangeImportControllerImportResults422ResponseError,
    _$ProviderDataExchangeImportControllerImportResults422ResponseError,
  ];

  @override
  final String wireName =
      r'ProviderDataExchangeImportControllerImportResults422ResponseError';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProviderDataExchangeImportControllerImportResults422ResponseError object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.code != null) {
      yield r'code';
      yield serializers.serialize(
        object.code,
        specifiedType: const FullType(String),
      );
    }
    if (object.message != null) {
      yield r'message';
      yield serializers.serialize(
        object.message,
        specifiedType: const FullType(String),
      );
    }
    if (object.details != null) {
      yield r'details';
      yield serializers.serialize(
        object.details,
        specifiedType: const FullType(ProviderDataExchangeImportRefusalDto),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    ProviderDataExchangeImportControllerImportResults422ResponseError object, {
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
    required ProviderDataExchangeImportControllerImportResults422ResponseErrorBuilder
    result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.code = valueDes;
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
        case r'details':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ProviderDataExchangeImportRefusalDto,
                    ),
                  )
                  as ProviderDataExchangeImportRefusalDto;
          result.details.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ProviderDataExchangeImportControllerImportResults422ResponseError deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        ProviderDataExchangeImportControllerImportResults422ResponseErrorBuilder();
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
