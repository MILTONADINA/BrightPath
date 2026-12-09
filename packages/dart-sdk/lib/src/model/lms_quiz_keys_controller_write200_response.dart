//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/lms_quiz_key_write_ack_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_quiz_keys_controller_write200_response.g.dart';

/// LmsQuizKeysControllerWrite200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class LmsQuizKeysControllerWrite200Response
    implements
        Built<
          LmsQuizKeysControllerWrite200Response,
          LmsQuizKeysControllerWrite200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  LmsQuizKeyWriteAckDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  LmsQuizKeysControllerWrite200Response._();

  factory LmsQuizKeysControllerWrite200Response([
    void updates(LmsQuizKeysControllerWrite200ResponseBuilder b),
  ]) = _$LmsQuizKeysControllerWrite200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsQuizKeysControllerWrite200ResponseBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsQuizKeysControllerWrite200Response> get serializer =>
      _$LmsQuizKeysControllerWrite200ResponseSerializer();
}

class _$LmsQuizKeysControllerWrite200ResponseSerializer
    implements PrimitiveSerializer<LmsQuizKeysControllerWrite200Response> {
  @override
  final Iterable<Type> types = const [
    LmsQuizKeysControllerWrite200Response,
    _$LmsQuizKeysControllerWrite200Response,
  ];

  @override
  final String wireName = r'LmsQuizKeysControllerWrite200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsQuizKeysControllerWrite200Response object, {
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
      specifiedType: const FullType(LmsQuizKeyWriteAckDto),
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
    LmsQuizKeysControllerWrite200Response object, {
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
    required LmsQuizKeysControllerWrite200ResponseBuilder result,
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
                    specifiedType: const FullType(LmsQuizKeyWriteAckDto),
                  )
                  as LmsQuizKeyWriteAckDto;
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
  LmsQuizKeysControllerWrite200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsQuizKeysControllerWrite200ResponseBuilder();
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
