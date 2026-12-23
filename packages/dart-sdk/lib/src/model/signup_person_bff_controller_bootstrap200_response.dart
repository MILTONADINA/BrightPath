//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/signup_bff_progress_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'signup_person_bff_controller_bootstrap200_response.g.dart';

/// SignupPersonBffControllerBootstrap200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class SignupPersonBffControllerBootstrap200Response
    implements
        Built<SignupPersonBffControllerBootstrap200Response,
            SignupPersonBffControllerBootstrap200ResponseBuilder> {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  SignupBffProgressDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  SignupPersonBffControllerBootstrap200Response._();

  factory SignupPersonBffControllerBootstrap200Response(
          [void updates(
              SignupPersonBffControllerBootstrap200ResponseBuilder b)]) =
      _$SignupPersonBffControllerBootstrap200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
          SignupPersonBffControllerBootstrap200ResponseBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SignupPersonBffControllerBootstrap200Response>
      get serializer =>
          _$SignupPersonBffControllerBootstrap200ResponseSerializer();
}

class _$SignupPersonBffControllerBootstrap200ResponseSerializer
    implements
        PrimitiveSerializer<SignupPersonBffControllerBootstrap200Response> {
  @override
  final Iterable<Type> types = const [
    SignupPersonBffControllerBootstrap200Response,
    _$SignupPersonBffControllerBootstrap200Response
  ];

  @override
  final String wireName = r'SignupPersonBffControllerBootstrap200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SignupPersonBffControllerBootstrap200Response object, {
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
      specifiedType: const FullType(SignupBffProgressDto),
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
    SignupPersonBffControllerBootstrap200Response object, {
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
    required SignupPersonBffControllerBootstrap200ResponseBuilder result,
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
            specifiedType: const FullType(SignupBffProgressDto),
          ) as SignupBffProgressDto;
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
  SignupPersonBffControllerBootstrap200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SignupPersonBffControllerBootstrap200ResponseBuilder();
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
