//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/lms_video_lessons_lesson_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_video_lessons_controller_schedule201_response.g.dart';

/// LmsVideoLessonsControllerSchedule201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class LmsVideoLessonsControllerSchedule201Response
    implements
        Built<
          LmsVideoLessonsControllerSchedule201Response,
          LmsVideoLessonsControllerSchedule201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  LmsVideoLessonsLessonResponseDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  LmsVideoLessonsControllerSchedule201Response._();

  factory LmsVideoLessonsControllerSchedule201Response([
    void updates(LmsVideoLessonsControllerSchedule201ResponseBuilder b),
  ]) = _$LmsVideoLessonsControllerSchedule201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    LmsVideoLessonsControllerSchedule201ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsVideoLessonsControllerSchedule201Response>
  get serializer => _$LmsVideoLessonsControllerSchedule201ResponseSerializer();
}

class _$LmsVideoLessonsControllerSchedule201ResponseSerializer
    implements
        PrimitiveSerializer<LmsVideoLessonsControllerSchedule201Response> {
  @override
  final Iterable<Type> types = const [
    LmsVideoLessonsControllerSchedule201Response,
    _$LmsVideoLessonsControllerSchedule201Response,
  ];

  @override
  final String wireName = r'LmsVideoLessonsControllerSchedule201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsVideoLessonsControllerSchedule201Response object, {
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
      specifiedType: const FullType(LmsVideoLessonsLessonResponseDto),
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
    LmsVideoLessonsControllerSchedule201Response object, {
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
    required LmsVideoLessonsControllerSchedule201ResponseBuilder result,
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
                      LmsVideoLessonsLessonResponseDto,
                    ),
                  )
                  as LmsVideoLessonsLessonResponseDto;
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
  LmsVideoLessonsControllerSchedule201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsVideoLessonsControllerSchedule201ResponseBuilder();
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
