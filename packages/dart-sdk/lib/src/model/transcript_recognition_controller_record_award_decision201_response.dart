//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/transcript_award_decision_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transcript_recognition_controller_record_award_decision201_response.g.dart';

/// TranscriptRecognitionControllerRecordAwardDecision201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class TranscriptRecognitionControllerRecordAwardDecision201Response
    implements
        Built<
          TranscriptRecognitionControllerRecordAwardDecision201Response,
          TranscriptRecognitionControllerRecordAwardDecision201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  TranscriptAwardDecisionResponseDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  TranscriptRecognitionControllerRecordAwardDecision201Response._();

  factory TranscriptRecognitionControllerRecordAwardDecision201Response([
    void updates(
      TranscriptRecognitionControllerRecordAwardDecision201ResponseBuilder b,
    ),
  ]) = _$TranscriptRecognitionControllerRecordAwardDecision201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    TranscriptRecognitionControllerRecordAwardDecision201ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<
    TranscriptRecognitionControllerRecordAwardDecision201Response
  >
  get serializer =>
      _$TranscriptRecognitionControllerRecordAwardDecision201ResponseSerializer();
}

class _$TranscriptRecognitionControllerRecordAwardDecision201ResponseSerializer
    implements
        PrimitiveSerializer<
          TranscriptRecognitionControllerRecordAwardDecision201Response
        > {
  @override
  final Iterable<Type> types = const [
    TranscriptRecognitionControllerRecordAwardDecision201Response,
    _$TranscriptRecognitionControllerRecordAwardDecision201Response,
  ];

  @override
  final String wireName =
      r'TranscriptRecognitionControllerRecordAwardDecision201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TranscriptRecognitionControllerRecordAwardDecision201Response object, {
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
      specifiedType: const FullType(TranscriptAwardDecisionResponseDto),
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
    TranscriptRecognitionControllerRecordAwardDecision201Response object, {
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
    required TranscriptRecognitionControllerRecordAwardDecision201ResponseBuilder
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
                      TranscriptAwardDecisionResponseDto,
                    ),
                  )
                  as TranscriptAwardDecisionResponseDto;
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
  TranscriptRecognitionControllerRecordAwardDecision201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        TranscriptRecognitionControllerRecordAwardDecision201ResponseBuilder();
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
