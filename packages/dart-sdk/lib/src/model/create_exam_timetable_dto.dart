//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_exam_timetable_dto.g.dart';

/// CreateExamTimetableDto
///
/// Properties:
/// * [examPeriodId] - Exam period
/// * [courseOfferingId] - Course offering
/// * [examVenueId] - Exam venue
/// * [examDate] - Exam date (YYYY-MM-DD)
/// * [startTime] - Start time (HH:mm)
/// * [endTime] - End time (HH:mm)
@BuiltValue()
abstract class CreateExamTimetableDto
    implements Built<CreateExamTimetableDto, CreateExamTimetableDtoBuilder> {
  /// Exam period
  @BuiltValueField(wireName: r'exam_period_id')
  String get examPeriodId;

  /// Course offering
  @BuiltValueField(wireName: r'course_offering_id')
  String get courseOfferingId;

  /// Exam venue
  @BuiltValueField(wireName: r'exam_venue_id')
  String? get examVenueId;

  /// Exam date (YYYY-MM-DD)
  @BuiltValueField(wireName: r'exam_date')
  String get examDate;

  /// Start time (HH:mm)
  @BuiltValueField(wireName: r'start_time')
  String get startTime;

  /// End time (HH:mm)
  @BuiltValueField(wireName: r'end_time')
  String get endTime;

  CreateExamTimetableDto._();

  factory CreateExamTimetableDto([
    void updates(CreateExamTimetableDtoBuilder b),
  ]) = _$CreateExamTimetableDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateExamTimetableDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateExamTimetableDto> get serializer =>
      _$CreateExamTimetableDtoSerializer();
}

class _$CreateExamTimetableDtoSerializer
    implements PrimitiveSerializer<CreateExamTimetableDto> {
  @override
  final Iterable<Type> types = const [
    CreateExamTimetableDto,
    _$CreateExamTimetableDto,
  ];

  @override
  final String wireName = r'CreateExamTimetableDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateExamTimetableDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'exam_period_id';
    yield serializers.serialize(
      object.examPeriodId,
      specifiedType: const FullType(String),
    );
    yield r'course_offering_id';
    yield serializers.serialize(
      object.courseOfferingId,
      specifiedType: const FullType(String),
    );
    if (object.examVenueId != null) {
      yield r'exam_venue_id';
      yield serializers.serialize(
        object.examVenueId,
        specifiedType: const FullType(String),
      );
    }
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
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateExamTimetableDto object, {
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
    required CreateExamTimetableDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'exam_period_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.examPeriodId = valueDes;
          break;
        case r'course_offering_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.courseOfferingId = valueDes;
          break;
        case r'exam_venue_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.examVenueId = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateExamTimetableDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateExamTimetableDtoBuilder();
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
