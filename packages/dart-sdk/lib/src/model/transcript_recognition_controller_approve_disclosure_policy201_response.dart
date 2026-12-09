//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/transcript_disclosure_policy_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transcript_recognition_controller_approve_disclosure_policy201_response.g.dart';

/// TranscriptRecognitionControllerApproveDisclosurePolicy201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class TranscriptRecognitionControllerApproveDisclosurePolicy201Response
    implements
        Built<
          TranscriptRecognitionControllerApproveDisclosurePolicy201Response,
          TranscriptRecognitionControllerApproveDisclosurePolicy201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  TranscriptDisclosurePolicyResponseDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  TranscriptRecognitionControllerApproveDisclosurePolicy201Response._();

  factory TranscriptRecognitionControllerApproveDisclosurePolicy201Response([
    void updates(
      TranscriptRecognitionControllerApproveDisclosurePolicy201ResponseBuilder
      b,
    ),
  ]) = _$TranscriptRecognitionControllerApproveDisclosurePolicy201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    TranscriptRecognitionControllerApproveDisclosurePolicy201ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<
    TranscriptRecognitionControllerApproveDisclosurePolicy201Response
  >
  get serializer =>
      _$TranscriptRecognitionControllerApproveDisclosurePolicy201ResponseSerializer();
}

class _$TranscriptRecognitionControllerApproveDisclosurePolicy201ResponseSerializer
    implements
        PrimitiveSerializer<
          TranscriptRecognitionControllerApproveDisclosurePolicy201Response
        > {
  @override
  final Iterable<Type> types = const [
    TranscriptRecognitionControllerApproveDisclosurePolicy201Response,
    _$TranscriptRecognitionControllerApproveDisclosurePolicy201Response,
  ];

  @override
  final String wireName =
      r'TranscriptRecognitionControllerApproveDisclosurePolicy201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TranscriptRecognitionControllerApproveDisclosurePolicy201Response object, {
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
      specifiedType: const FullType(TranscriptDisclosurePolicyResponseDto),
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
    TranscriptRecognitionControllerApproveDisclosurePolicy201Response object, {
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
    required TranscriptRecognitionControllerApproveDisclosurePolicy201ResponseBuilder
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
                      TranscriptDisclosurePolicyResponseDto,
                    ),
                  )
                  as TranscriptDisclosurePolicyResponseDto;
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
  TranscriptRecognitionControllerApproveDisclosurePolicy201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        TranscriptRecognitionControllerApproveDisclosurePolicy201ResponseBuilder();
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
