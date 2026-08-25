//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/verify_mfa_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'security_mfa_controller_verify_mfa200_response.g.dart';

/// SecurityMfaControllerVerifyMfa200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class SecurityMfaControllerVerifyMfa200Response
    implements
        Built<
          SecurityMfaControllerVerifyMfa200Response,
          SecurityMfaControllerVerifyMfa200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  VerifyMfaResponseDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  SecurityMfaControllerVerifyMfa200Response._();

  factory SecurityMfaControllerVerifyMfa200Response([
    void updates(SecurityMfaControllerVerifyMfa200ResponseBuilder b),
  ]) = _$SecurityMfaControllerVerifyMfa200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SecurityMfaControllerVerifyMfa200ResponseBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SecurityMfaControllerVerifyMfa200Response> get serializer =>
      _$SecurityMfaControllerVerifyMfa200ResponseSerializer();
}

class _$SecurityMfaControllerVerifyMfa200ResponseSerializer
    implements PrimitiveSerializer<SecurityMfaControllerVerifyMfa200Response> {
  @override
  final Iterable<Type> types = const [
    SecurityMfaControllerVerifyMfa200Response,
    _$SecurityMfaControllerVerifyMfa200Response,
  ];

  @override
  final String wireName = r'SecurityMfaControllerVerifyMfa200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SecurityMfaControllerVerifyMfa200Response object, {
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
      specifiedType: const FullType(VerifyMfaResponseDto),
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
    SecurityMfaControllerVerifyMfa200Response object, {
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
    required SecurityMfaControllerVerifyMfa200ResponseBuilder result,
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
                    specifiedType: const FullType(VerifyMfaResponseDto),
                  )
                  as VerifyMfaResponseDto;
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
  SecurityMfaControllerVerifyMfa200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SecurityMfaControllerVerifyMfa200ResponseBuilder();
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
