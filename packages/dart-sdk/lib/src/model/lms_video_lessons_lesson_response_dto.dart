//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_video_lessons_lesson_response_dto.g.dart';

/// LmsVideoLessonsLessonResponseDto
///
/// Properties:
/// * [id]
/// * [classId]
/// * [subjectId]
/// * [lessonVersion]
/// * [status]
/// * [startsAt]
/// * [endsAt]
/// * [schoolTimezone]
/// * [localDate]
/// * [localStartTime]
/// * [localEndTime]
/// * [meetingState] - creating: the provider room is being created or reconciled - do not schedule again.
/// * [audienceSize] - Current derived audience size; null in list views.
/// * [createdAt]
@BuiltValue()
abstract class LmsVideoLessonsLessonResponseDto
    implements
        Built<
          LmsVideoLessonsLessonResponseDto,
          LmsVideoLessonsLessonResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'class_id')
  String get classId;

  @BuiltValueField(wireName: r'subject_id')
  String get subjectId;

  @BuiltValueField(wireName: r'lesson_version')
  num get lessonVersion;

  @BuiltValueField(wireName: r'status')
  LmsVideoLessonsLessonResponseDtoStatusEnum get status;
  // enum statusEnum {  scheduled,  superseded,  cancelled,  };

  @BuiltValueField(wireName: r'starts_at')
  DateTime get startsAt;

  @BuiltValueField(wireName: r'ends_at')
  DateTime get endsAt;

  @BuiltValueField(wireName: r'school_timezone')
  String get schoolTimezone;

  @BuiltValueField(wireName: r'local_date')
  String get localDate;

  @BuiltValueField(wireName: r'local_start_time')
  String get localStartTime;

  @BuiltValueField(wireName: r'local_end_time')
  String get localEndTime;

  /// creating: the provider room is being created or reconciled - do not schedule again.
  @BuiltValueField(wireName: r'meeting_state')
  LmsVideoLessonsLessonResponseDtoMeetingStateEnum get meetingState;
  // enum meetingStateEnum {  creating,  ready,  unavailable,  };

  /// Current derived audience size; null in list views.
  @BuiltValueField(wireName: r'audience_size')
  num? get audienceSize;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  LmsVideoLessonsLessonResponseDto._();

  factory LmsVideoLessonsLessonResponseDto([
    void updates(LmsVideoLessonsLessonResponseDtoBuilder b),
  ]) = _$LmsVideoLessonsLessonResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsVideoLessonsLessonResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsVideoLessonsLessonResponseDto> get serializer =>
      _$LmsVideoLessonsLessonResponseDtoSerializer();
}

class _$LmsVideoLessonsLessonResponseDtoSerializer
    implements PrimitiveSerializer<LmsVideoLessonsLessonResponseDto> {
  @override
  final Iterable<Type> types = const [
    LmsVideoLessonsLessonResponseDto,
    _$LmsVideoLessonsLessonResponseDto,
  ];

  @override
  final String wireName = r'LmsVideoLessonsLessonResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsVideoLessonsLessonResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'class_id';
    yield serializers.serialize(
      object.classId,
      specifiedType: const FullType(String),
    );
    yield r'subject_id';
    yield serializers.serialize(
      object.subjectId,
      specifiedType: const FullType(String),
    );
    yield r'lesson_version';
    yield serializers.serialize(
      object.lessonVersion,
      specifiedType: const FullType(num),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(LmsVideoLessonsLessonResponseDtoStatusEnum),
    );
    yield r'starts_at';
    yield serializers.serialize(
      object.startsAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'ends_at';
    yield serializers.serialize(
      object.endsAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'school_timezone';
    yield serializers.serialize(
      object.schoolTimezone,
      specifiedType: const FullType(String),
    );
    yield r'local_date';
    yield serializers.serialize(
      object.localDate,
      specifiedType: const FullType(String),
    );
    yield r'local_start_time';
    yield serializers.serialize(
      object.localStartTime,
      specifiedType: const FullType(String),
    );
    yield r'local_end_time';
    yield serializers.serialize(
      object.localEndTime,
      specifiedType: const FullType(String),
    );
    yield r'meeting_state';
    yield serializers.serialize(
      object.meetingState,
      specifiedType: const FullType(
        LmsVideoLessonsLessonResponseDtoMeetingStateEnum,
      ),
    );
    yield r'audience_size';
    yield object.audienceSize == null
        ? null
        : serializers.serialize(
            object.audienceSize,
            specifiedType: const FullType.nullable(num),
          );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsVideoLessonsLessonResponseDto object, {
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
    required LmsVideoLessonsLessonResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'class_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.classId = valueDes;
          break;
        case r'subject_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.subjectId = valueDes;
          break;
        case r'lesson_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.lessonVersion = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsVideoLessonsLessonResponseDtoStatusEnum,
                    ),
                  )
                  as LmsVideoLessonsLessonResponseDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'starts_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.startsAt = valueDes;
          break;
        case r'ends_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.endsAt = valueDes;
          break;
        case r'school_timezone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.schoolTimezone = valueDes;
          break;
        case r'local_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.localDate = valueDes;
          break;
        case r'local_start_time':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.localStartTime = valueDes;
          break;
        case r'local_end_time':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.localEndTime = valueDes;
          break;
        case r'meeting_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsVideoLessonsLessonResponseDtoMeetingStateEnum,
                    ),
                  )
                  as LmsVideoLessonsLessonResponseDtoMeetingStateEnum;
          result.meetingState = valueDes;
          break;
        case r'audience_size':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.audienceSize = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsVideoLessonsLessonResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsVideoLessonsLessonResponseDtoBuilder();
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

class LmsVideoLessonsLessonResponseDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'scheduled')
  static const LmsVideoLessonsLessonResponseDtoStatusEnum scheduled =
      _$lmsVideoLessonsLessonResponseDtoStatusEnum_scheduled;
  @BuiltValueEnumConst(wireName: r'superseded')
  static const LmsVideoLessonsLessonResponseDtoStatusEnum superseded =
      _$lmsVideoLessonsLessonResponseDtoStatusEnum_superseded;
  @BuiltValueEnumConst(wireName: r'cancelled')
  static const LmsVideoLessonsLessonResponseDtoStatusEnum cancelled =
      _$lmsVideoLessonsLessonResponseDtoStatusEnum_cancelled;

  static Serializer<LmsVideoLessonsLessonResponseDtoStatusEnum>
  get serializer => _$lmsVideoLessonsLessonResponseDtoStatusEnumSerializer;

  const LmsVideoLessonsLessonResponseDtoStatusEnum._(String name) : super(name);

  static BuiltSet<LmsVideoLessonsLessonResponseDtoStatusEnum> get values =>
      _$lmsVideoLessonsLessonResponseDtoStatusEnumValues;
  static LmsVideoLessonsLessonResponseDtoStatusEnum valueOf(String name) =>
      _$lmsVideoLessonsLessonResponseDtoStatusEnumValueOf(name);
}

class LmsVideoLessonsLessonResponseDtoMeetingStateEnum extends EnumClass {
  /// creating: the provider room is being created or reconciled - do not schedule again.
  @BuiltValueEnumConst(wireName: r'creating')
  static const LmsVideoLessonsLessonResponseDtoMeetingStateEnum creating =
      _$lmsVideoLessonsLessonResponseDtoMeetingStateEnum_creating;

  /// creating: the provider room is being created or reconciled - do not schedule again.
  @BuiltValueEnumConst(wireName: r'ready')
  static const LmsVideoLessonsLessonResponseDtoMeetingStateEnum ready =
      _$lmsVideoLessonsLessonResponseDtoMeetingStateEnum_ready;

  /// creating: the provider room is being created or reconciled - do not schedule again.
  @BuiltValueEnumConst(wireName: r'unavailable')
  static const LmsVideoLessonsLessonResponseDtoMeetingStateEnum unavailable =
      _$lmsVideoLessonsLessonResponseDtoMeetingStateEnum_unavailable;

  static Serializer<LmsVideoLessonsLessonResponseDtoMeetingStateEnum>
  get serializer =>
      _$lmsVideoLessonsLessonResponseDtoMeetingStateEnumSerializer;

  const LmsVideoLessonsLessonResponseDtoMeetingStateEnum._(String name)
    : super(name);

  static BuiltSet<LmsVideoLessonsLessonResponseDtoMeetingStateEnum>
  get values => _$lmsVideoLessonsLessonResponseDtoMeetingStateEnumValues;
  static LmsVideoLessonsLessonResponseDtoMeetingStateEnum valueOf(
    String name,
  ) => _$lmsVideoLessonsLessonResponseDtoMeetingStateEnumValueOf(name);
}
