//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/lms_video_lessons_page_meta_dto.dart';
import 'package:brightpath_api/src/model/lms_video_lessons_lesson_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_video_lessons_page_response_dto.g.dart';

/// LmsVideoLessonsPageResponseDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class LmsVideoLessonsPageResponseDto
    implements
        Built<
          LmsVideoLessonsPageResponseDto,
          LmsVideoLessonsPageResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<LmsVideoLessonsLessonResponseDto> get data;

  @BuiltValueField(wireName: r'meta')
  LmsVideoLessonsPageMetaDto get meta;

  LmsVideoLessonsPageResponseDto._();

  factory LmsVideoLessonsPageResponseDto([
    void updates(LmsVideoLessonsPageResponseDtoBuilder b),
  ]) = _$LmsVideoLessonsPageResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsVideoLessonsPageResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsVideoLessonsPageResponseDto> get serializer =>
      _$LmsVideoLessonsPageResponseDtoSerializer();
}

class _$LmsVideoLessonsPageResponseDtoSerializer
    implements PrimitiveSerializer<LmsVideoLessonsPageResponseDto> {
  @override
  final Iterable<Type> types = const [
    LmsVideoLessonsPageResponseDto,
    _$LmsVideoLessonsPageResponseDto,
  ];

  @override
  final String wireName = r'LmsVideoLessonsPageResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsVideoLessonsPageResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(LmsVideoLessonsLessonResponseDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(LmsVideoLessonsPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsVideoLessonsPageResponseDto object, {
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
    required LmsVideoLessonsPageResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(LmsVideoLessonsLessonResponseDto),
                    ]),
                  )
                  as BuiltList<LmsVideoLessonsLessonResponseDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(LmsVideoLessonsPageMetaDto),
                  )
                  as LmsVideoLessonsPageMetaDto;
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
  LmsVideoLessonsPageResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsVideoLessonsPageResponseDtoBuilder();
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
