//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/transcript_retrieval_access_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transcript_fee_controller_retrieval_access200_response.g.dart';

/// TranscriptFeeControllerRetrievalAccess200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class TranscriptFeeControllerRetrievalAccess200Response
    implements
        Built<
          TranscriptFeeControllerRetrievalAccess200Response,
          TranscriptFeeControllerRetrievalAccess200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  TranscriptRetrievalAccessResponseDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  TranscriptFeeControllerRetrievalAccess200Response._();

  factory TranscriptFeeControllerRetrievalAccess200Response([
    void updates(TranscriptFeeControllerRetrievalAccess200ResponseBuilder b),
  ]) = _$TranscriptFeeControllerRetrievalAccess200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    TranscriptFeeControllerRetrievalAccess200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TranscriptFeeControllerRetrievalAccess200Response>
  get serializer =>
      _$TranscriptFeeControllerRetrievalAccess200ResponseSerializer();
}

class _$TranscriptFeeControllerRetrievalAccess200ResponseSerializer
    implements
        PrimitiveSerializer<TranscriptFeeControllerRetrievalAccess200Response> {
  @override
  final Iterable<Type> types = const [
    TranscriptFeeControllerRetrievalAccess200Response,
    _$TranscriptFeeControllerRetrievalAccess200Response,
  ];

  @override
  final String wireName = r'TranscriptFeeControllerRetrievalAccess200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TranscriptFeeControllerRetrievalAccess200Response object, {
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
      specifiedType: const FullType(TranscriptRetrievalAccessResponseDto),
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
    TranscriptFeeControllerRetrievalAccess200Response object, {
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
    required TranscriptFeeControllerRetrievalAccess200ResponseBuilder result,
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
                      TranscriptRetrievalAccessResponseDto,
                    ),
                  )
                  as TranscriptRetrievalAccessResponseDto;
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
  TranscriptFeeControllerRetrievalAccess200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TranscriptFeeControllerRetrievalAccess200ResponseBuilder();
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
