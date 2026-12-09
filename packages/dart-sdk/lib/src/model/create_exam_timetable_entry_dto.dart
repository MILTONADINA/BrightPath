//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_exam_timetable_entry_dto.g.dart';

/// CreateExamTimetableEntryDto
///
/// Properties:
/// * [examSessionId] - Exam session ID
/// * [subjectId] - Subject ID
/// * [examDate] - Exam date
/// * [startTime] - Start time (HH:MM)
/// * [endTime] - End time (HH:MM)
/// * [durationMinutes] - Duration in minutes
/// * [venue] - Venue
@BuiltValue()
abstract class CreateExamTimetableEntryDto
    implements
        Built<CreateExamTimetableEntryDto, CreateExamTimetableEntryDtoBuilder> {
  /// Exam session ID
  @BuiltValueField(wireName: r'exam_session_id')
  String get examSessionId;

  /// Subject ID
  @BuiltValueField(wireName: r'subject_id')
  String get subjectId;

  /// Exam date
  @BuiltValueField(wireName: r'exam_date')
  String get examDate;

  /// Start time (HH:MM)
  @BuiltValueField(wireName: r'start_time')
  String get startTime;

  /// End time (HH:MM)
  @BuiltValueField(wireName: r'end_time')
  String get endTime;

  /// Duration in minutes
  @BuiltValueField(wireName: r'duration_minutes')
  num get durationMinutes;

  /// Venue
  @BuiltValueField(wireName: r'venue')
  String? get venue;

  CreateExamTimetableEntryDto._();

  factory CreateExamTimetableEntryDto([
    void updates(CreateExamTimetableEntryDtoBuilder b),
  ]) = _$CreateExamTimetableEntryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateExamTimetableEntryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateExamTimetableEntryDto> get serializer =>
      _$CreateExamTimetableEntryDtoSerializer();
}

class _$CreateExamTimetableEntryDtoSerializer
    implements PrimitiveSerializer<CreateExamTimetableEntryDto> {
  @override
  final Iterable<Type> types = const [
    CreateExamTimetableEntryDto,
    _$CreateExamTimetableEntryDto,
  ];

  @override
  final String wireName = r'CreateExamTimetableEntryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateExamTimetableEntryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'exam_session_id';
    yield serializers.serialize(
      object.examSessionId,
      specifiedType: const FullType(String),
    );
    yield r'subject_id';
    yield serializers.serialize(
      object.subjectId,
      specifiedType: const FullType(String),
    );
    yield r'exam_date';
    yield serializers.serialize(
      object.examDate,
      specifiedType: const FullType(String),
    );
    yield r'start_time';
    yield serializers.serialize(
      object.startTime,
      specifiedType: const FullType(String),
    );
    yield r'end_time';
    yield serializers.serialize(
      object.endTime,
      specifiedType: const FullType(String),
    );
    yield r'duration_minutes';
    yield serializers.serialize(
      object.durationMinutes,
      specifiedType: const FullType(num),
    );
    if (object.venue != null) {
      yield r'venue';
      yield serializers.serialize(
        object.venue,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateExamTimetableEntryDto object, {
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
    required CreateExamTimetableEntryDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'exam_session_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.examSessionId = valueDes;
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
        case r'exam_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.examDate = valueDes;
          break;
        case r'start_time':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.startTime = valueDes;
          break;
        case r'end_time':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.endTime = valueDes;
          break;
        case r'duration_minutes':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.durationMinutes = valueDes;
          break;
        case r'venue':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.venue = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateExamTimetableEntryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateExamTimetableEntryDtoBuilder();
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
