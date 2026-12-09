//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/provider_data_exchange_submission_detail_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'provider_data_exchange_controller_submit201_response.g.dart';

/// ProviderDataExchangeControllerSubmit201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class ProviderDataExchangeControllerSubmit201Response
    implements
        Built<
          ProviderDataExchangeControllerSubmit201Response,
          ProviderDataExchangeControllerSubmit201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  ProviderDataExchangeSubmissionDetailDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  ProviderDataExchangeControllerSubmit201Response._();

  factory ProviderDataExchangeControllerSubmit201Response([
    void updates(ProviderDataExchangeControllerSubmit201ResponseBuilder b),
  ]) = _$ProviderDataExchangeControllerSubmit201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    ProviderDataExchangeControllerSubmit201ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProviderDataExchangeControllerSubmit201Response>
  get serializer =>
      _$ProviderDataExchangeControllerSubmit201ResponseSerializer();
}

class _$ProviderDataExchangeControllerSubmit201ResponseSerializer
    implements
        PrimitiveSerializer<ProviderDataExchangeControllerSubmit201Response> {
  @override
  final Iterable<Type> types = const [
    ProviderDataExchangeControllerSubmit201Response,
    _$ProviderDataExchangeControllerSubmit201Response,
  ];

  @override
  final String wireName = r'ProviderDataExchangeControllerSubmit201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProviderDataExchangeControllerSubmit201Response object, {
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
      specifiedType: const FullType(ProviderDataExchangeSubmissionDetailDto),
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
    ProviderDataExchangeControllerSubmit201Response object, {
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
    required ProviderDataExchangeControllerSubmit201ResponseBuilder result,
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
                      ProviderDataExchangeSubmissionDetailDto,
                    ),
                  )
                  as ProviderDataExchangeSubmissionDetailDto;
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
  ProviderDataExchangeControllerSubmit201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProviderDataExchangeControllerSubmit201ResponseBuilder();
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
