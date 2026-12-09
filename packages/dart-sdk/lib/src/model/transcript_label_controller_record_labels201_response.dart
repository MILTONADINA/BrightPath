//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/transcript_label_record_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transcript_label_controller_record_labels201_response.g.dart';

/// TranscriptLabelControllerRecordLabels201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class TranscriptLabelControllerRecordLabels201Response
    implements
        Built<
          TranscriptLabelControllerRecordLabels201Response,
          TranscriptLabelControllerRecordLabels201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  TranscriptLabelRecordResponseDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  TranscriptLabelControllerRecordLabels201Response._();

  factory TranscriptLabelControllerRecordLabels201Response([
    void updates(TranscriptLabelControllerRecordLabels201ResponseBuilder b),
  ]) = _$TranscriptLabelControllerRecordLabels201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    TranscriptLabelControllerRecordLabels201ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TranscriptLabelControllerRecordLabels201Response>
  get serializer =>
      _$TranscriptLabelControllerRecordLabels201ResponseSerializer();
}

class _$TranscriptLabelControllerRecordLabels201ResponseSerializer
    implements
        PrimitiveSerializer<TranscriptLabelControllerRecordLabels201Response> {
  @override
  final Iterable<Type> types = const [
    TranscriptLabelControllerRecordLabels201Response,
    _$TranscriptLabelControllerRecordLabels201Response,
  ];

  @override
  final String wireName = r'TranscriptLabelControllerRecordLabels201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TranscriptLabelControllerRecordLabels201Response object, {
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
      specifiedType: const FullType(TranscriptLabelRecordResponseDto),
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
    TranscriptLabelControllerRecordLabels201Response object, {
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
    required TranscriptLabelControllerRecordLabels201ResponseBuilder result,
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
                      TranscriptLabelRecordResponseDto,
                    ),
                  )
                  as TranscriptLabelRecordResponseDto;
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
  TranscriptLabelControllerRecordLabels201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TranscriptLabelControllerRecordLabels201ResponseBuilder();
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
