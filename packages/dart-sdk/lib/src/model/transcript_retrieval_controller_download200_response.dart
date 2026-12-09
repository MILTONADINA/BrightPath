//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'dart:typed_data';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transcript_retrieval_controller_download200_response.g.dart';

/// TranscriptRetrievalControllerDownload200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class TranscriptRetrievalControllerDownload200Response
    implements
        Built<
          TranscriptRetrievalControllerDownload200Response,
          TranscriptRetrievalControllerDownload200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  Uint8List get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  TranscriptRetrievalControllerDownload200Response._();

  factory TranscriptRetrievalControllerDownload200Response([
    void updates(TranscriptRetrievalControllerDownload200ResponseBuilder b),
  ]) = _$TranscriptRetrievalControllerDownload200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    TranscriptRetrievalControllerDownload200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TranscriptRetrievalControllerDownload200Response>
  get serializer =>
      _$TranscriptRetrievalControllerDownload200ResponseSerializer();
}

class _$TranscriptRetrievalControllerDownload200ResponseSerializer
    implements
        PrimitiveSerializer<TranscriptRetrievalControllerDownload200Response> {
  @override
  final Iterable<Type> types = const [
    TranscriptRetrievalControllerDownload200Response,
    _$TranscriptRetrievalControllerDownload200Response,
  ];

  @override
  final String wireName = r'TranscriptRetrievalControllerDownload200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TranscriptRetrievalControllerDownload200Response object, {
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
      specifiedType: const FullType(Uint8List),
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
    TranscriptRetrievalControllerDownload200Response object, {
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
    required TranscriptRetrievalControllerDownload200ResponseBuilder result,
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
                    specifiedType: const FullType(Uint8List),
                  )
                  as Uint8List;
          result.data = valueDes;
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
  TranscriptRetrievalControllerDownload200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TranscriptRetrievalControllerDownload200ResponseBuilder();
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
