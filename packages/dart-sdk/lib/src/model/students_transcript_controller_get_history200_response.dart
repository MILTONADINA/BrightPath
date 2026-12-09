//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/student_transcript_page_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'students_transcript_controller_get_history200_response.g.dart';

/// StudentsTranscriptControllerGetHistory200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class StudentsTranscriptControllerGetHistory200Response
    implements
        Built<
          StudentsTranscriptControllerGetHistory200Response,
          StudentsTranscriptControllerGetHistory200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  StudentTranscriptPageDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  StudentsTranscriptControllerGetHistory200Response._();

  factory StudentsTranscriptControllerGetHistory200Response([
    void updates(StudentsTranscriptControllerGetHistory200ResponseBuilder b),
  ]) = _$StudentsTranscriptControllerGetHistory200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    StudentsTranscriptControllerGetHistory200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StudentsTranscriptControllerGetHistory200Response>
  get serializer =>
      _$StudentsTranscriptControllerGetHistory200ResponseSerializer();
}

class _$StudentsTranscriptControllerGetHistory200ResponseSerializer
    implements
        PrimitiveSerializer<StudentsTranscriptControllerGetHistory200Response> {
  @override
  final Iterable<Type> types = const [
    StudentsTranscriptControllerGetHistory200Response,
    _$StudentsTranscriptControllerGetHistory200Response,
  ];

  @override
  final String wireName = r'StudentsTranscriptControllerGetHistory200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StudentsTranscriptControllerGetHistory200Response object, {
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
      specifiedType: const FullType(StudentTranscriptPageDto),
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
    StudentsTranscriptControllerGetHistory200Response object, {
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
    required StudentsTranscriptControllerGetHistory200ResponseBuilder result,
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
                    specifiedType: const FullType(StudentTranscriptPageDto),
                  )
                  as StudentTranscriptPageDto;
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
  StudentsTranscriptControllerGetHistory200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StudentsTranscriptControllerGetHistory200ResponseBuilder();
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
