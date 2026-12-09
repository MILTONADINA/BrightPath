//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_video_lessons_schedule_dto.g.dart';

/// LmsVideoLessonsScheduleDto
///
/// Properties:
/// * [intentId] - Client intent id; bound with the Idempotency-Key to the request digest.
/// * [classId] - The class (classes.id) the lesson is for.
/// * [subjectId]
/// * [localDate] - School-local calendar date.
/// * [localStartTime] - School-local start time (24h).
/// * [localEndTime] - School-local end time (24h), same day.
@BuiltValue()
abstract class LmsVideoLessonsScheduleDto
    implements
        Built<LmsVideoLessonsScheduleDto, LmsVideoLessonsScheduleDtoBuilder> {
  /// Client intent id; bound with the Idempotency-Key to the request digest.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The class (classes.id) the lesson is for.
  @BuiltValueField(wireName: r'class_id')
  String get classId;

  @BuiltValueField(wireName: r'subject_id')
  String get subjectId;

  /// School-local calendar date.
  @BuiltValueField(wireName: r'local_date')
  String get localDate;

  /// School-local start time (24h).
  @BuiltValueField(wireName: r'local_start_time')
  String get localStartTime;

  /// School-local end time (24h), same day.
  @BuiltValueField(wireName: r'local_end_time')
  String get localEndTime;

  LmsVideoLessonsScheduleDto._();

  factory LmsVideoLessonsScheduleDto([
    void updates(LmsVideoLessonsScheduleDtoBuilder b),
  ]) = _$LmsVideoLessonsScheduleDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsVideoLessonsScheduleDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsVideoLessonsScheduleDto> get serializer =>
      _$LmsVideoLessonsScheduleDtoSerializer();
}

class _$LmsVideoLessonsScheduleDtoSerializer
    implements PrimitiveSerializer<LmsVideoLessonsScheduleDto> {
  @override
  final Iterable<Type> types = const [
    LmsVideoLessonsScheduleDto,
    _$LmsVideoLessonsScheduleDto,
  ];

  @override
  final String wireName = r'LmsVideoLessonsScheduleDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsVideoLessonsScheduleDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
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
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsVideoLessonsScheduleDto object, {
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
    required LmsVideoLessonsScheduleDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsVideoLessonsScheduleDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsVideoLessonsScheduleDtoBuilder();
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
