//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/transcript_custody_record_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transcript_retrieval_controller_record_custody201_response.g.dart';

/// TranscriptRetrievalControllerRecordCustody201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class TranscriptRetrievalControllerRecordCustody201Response
    implements
        Built<
          TranscriptRetrievalControllerRecordCustody201Response,
          TranscriptRetrievalControllerRecordCustody201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  TranscriptCustodyRecordResponseDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  TranscriptRetrievalControllerRecordCustody201Response._();

  factory TranscriptRetrievalControllerRecordCustody201Response([
    void updates(
      TranscriptRetrievalControllerRecordCustody201ResponseBuilder b,
    ),
  ]) = _$TranscriptRetrievalControllerRecordCustody201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    TranscriptRetrievalControllerRecordCustody201ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TranscriptRetrievalControllerRecordCustody201Response>
  get serializer =>
      _$TranscriptRetrievalControllerRecordCustody201ResponseSerializer();
}

class _$TranscriptRetrievalControllerRecordCustody201ResponseSerializer
    implements
        PrimitiveSerializer<
          TranscriptRetrievalControllerRecordCustody201Response
        > {
  @override
  final Iterable<Type> types = const [
    TranscriptRetrievalControllerRecordCustody201Response,
    _$TranscriptRetrievalControllerRecordCustody201Response,
  ];

  @override
  final String wireName =
      r'TranscriptRetrievalControllerRecordCustody201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TranscriptRetrievalControllerRecordCustody201Response object, {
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
      specifiedType: const FullType(TranscriptCustodyRecordResponseDto),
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
    TranscriptRetrievalControllerRecordCustody201Response object, {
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
    required TranscriptRetrievalControllerRecordCustody201ResponseBuilder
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
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TranscriptCustodyRecordResponseDto,
                    ),
                  )
                  as TranscriptCustodyRecordResponseDto;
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
  TranscriptRetrievalControllerRecordCustody201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        TranscriptRetrievalControllerRecordCustody201ResponseBuilder();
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
