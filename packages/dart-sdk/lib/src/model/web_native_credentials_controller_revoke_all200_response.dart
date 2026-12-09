//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/web_native_credentials_revoke_outcome_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'web_native_credentials_controller_revoke_all200_response.g.dart';

/// WebNativeCredentialsControllerRevokeAll200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class WebNativeCredentialsControllerRevokeAll200Response
    implements
        Built<
          WebNativeCredentialsControllerRevokeAll200Response,
          WebNativeCredentialsControllerRevokeAll200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  WebNativeCredentialsRevokeOutcomeDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  WebNativeCredentialsControllerRevokeAll200Response._();

  factory WebNativeCredentialsControllerRevokeAll200Response([
    void updates(WebNativeCredentialsControllerRevokeAll200ResponseBuilder b),
  ]) = _$WebNativeCredentialsControllerRevokeAll200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    WebNativeCredentialsControllerRevokeAll200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WebNativeCredentialsControllerRevokeAll200Response>
  get serializer =>
      _$WebNativeCredentialsControllerRevokeAll200ResponseSerializer();
}

class _$WebNativeCredentialsControllerRevokeAll200ResponseSerializer
    implements
        PrimitiveSerializer<
          WebNativeCredentialsControllerRevokeAll200Response
        > {
  @override
  final Iterable<Type> types = const [
    WebNativeCredentialsControllerRevokeAll200Response,
    _$WebNativeCredentialsControllerRevokeAll200Response,
  ];

  @override
  final String wireName = r'WebNativeCredentialsControllerRevokeAll200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WebNativeCredentialsControllerRevokeAll200Response object, {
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
      specifiedType: const FullType(WebNativeCredentialsRevokeOutcomeDto),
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
    WebNativeCredentialsControllerRevokeAll200Response object, {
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
    required WebNativeCredentialsControllerRevokeAll200ResponseBuilder result,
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
                      WebNativeCredentialsRevokeOutcomeDto,
                    ),
                  )
                  as WebNativeCredentialsRevokeOutcomeDto;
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
  WebNativeCredentialsControllerRevokeAll200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WebNativeCredentialsControllerRevokeAll200ResponseBuilder();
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
