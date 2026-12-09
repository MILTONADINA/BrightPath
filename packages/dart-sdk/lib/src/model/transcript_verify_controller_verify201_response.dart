//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/transcript_verify_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transcript_verify_controller_verify201_response.g.dart';

/// TranscriptVerifyControllerVerify201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class TranscriptVerifyControllerVerify201Response
    implements
        Built<
          TranscriptVerifyControllerVerify201Response,
          TranscriptVerifyControllerVerify201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  TranscriptVerifyResponseDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  TranscriptVerifyControllerVerify201Response._();

  factory TranscriptVerifyControllerVerify201Response([
    void updates(TranscriptVerifyControllerVerify201ResponseBuilder b),
  ]) = _$TranscriptVerifyControllerVerify201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TranscriptVerifyControllerVerify201ResponseBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TranscriptVerifyControllerVerify201Response>
  get serializer => _$TranscriptVerifyControllerVerify201ResponseSerializer();
}

class _$TranscriptVerifyControllerVerify201ResponseSerializer
    implements
        PrimitiveSerializer<TranscriptVerifyControllerVerify201Response> {
  @override
  final Iterable<Type> types = const [
    TranscriptVerifyControllerVerify201Response,
    _$TranscriptVerifyControllerVerify201Response,
  ];

  @override
  final String wireName = r'TranscriptVerifyControllerVerify201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TranscriptVerifyControllerVerify201Response object, {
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
      specifiedType: const FullType(TranscriptVerifyResponseDto),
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
    TranscriptVerifyControllerVerify201Response object, {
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
    required TranscriptVerifyControllerVerify201ResponseBuilder result,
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
                    specifiedType: const FullType(TranscriptVerifyResponseDto),
                  )
                  as TranscriptVerifyResponseDto;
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
  TranscriptVerifyControllerVerify201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TranscriptVerifyControllerVerify201ResponseBuilder();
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
