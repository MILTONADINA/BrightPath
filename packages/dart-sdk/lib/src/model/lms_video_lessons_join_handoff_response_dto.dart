//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_video_lessons_join_handoff_response_dto.g.dart';

/// LmsVideoLessonsJoinHandoffResponseDto
///
/// Properties:
/// * [lessonId]
/// * [handoffToken] - Opaque, participant-bound, single-use handoff. Not a URL.
/// * [expiresAt]
/// * [singleUse]
@BuiltValue()
abstract class LmsVideoLessonsJoinHandoffResponseDto
    implements
        Built<
          LmsVideoLessonsJoinHandoffResponseDto,
          LmsVideoLessonsJoinHandoffResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'lesson_id')
  String get lessonId;

  /// Opaque, participant-bound, single-use handoff. Not a URL.
  @BuiltValueField(wireName: r'handoff_token')
  String get handoffToken;

  @BuiltValueField(wireName: r'expires_at')
  DateTime get expiresAt;

  @BuiltValueField(wireName: r'single_use')
  bool get singleUse;

  LmsVideoLessonsJoinHandoffResponseDto._();

  factory LmsVideoLessonsJoinHandoffResponseDto([
    void updates(LmsVideoLessonsJoinHandoffResponseDtoBuilder b),
  ]) = _$LmsVideoLessonsJoinHandoffResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsVideoLessonsJoinHandoffResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsVideoLessonsJoinHandoffResponseDto> get serializer =>
      _$LmsVideoLessonsJoinHandoffResponseDtoSerializer();
}

class _$LmsVideoLessonsJoinHandoffResponseDtoSerializer
    implements PrimitiveSerializer<LmsVideoLessonsJoinHandoffResponseDto> {
  @override
  final Iterable<Type> types = const [
    LmsVideoLessonsJoinHandoffResponseDto,
    _$LmsVideoLessonsJoinHandoffResponseDto,
  ];

  @override
  final String wireName = r'LmsVideoLessonsJoinHandoffResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsVideoLessonsJoinHandoffResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'lesson_id';
    yield serializers.serialize(
      object.lessonId,
      specifiedType: const FullType(String),
    );
    yield r'handoff_token';
    yield serializers.serialize(
      object.handoffToken,
      specifiedType: const FullType(String),
    );
    yield r'expires_at';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'single_use';
    yield serializers.serialize(
      object.singleUse,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsVideoLessonsJoinHandoffResponseDto object, {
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
    required LmsVideoLessonsJoinHandoffResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'lesson_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.lessonId = valueDes;
          break;
        case r'handoff_token':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.handoffToken = valueDes;
          break;
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.expiresAt = valueDes;
          break;
        case r'single_use':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.singleUse = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsVideoLessonsJoinHandoffResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsVideoLessonsJoinHandoffResponseDtoBuilder();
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
