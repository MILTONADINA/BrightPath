//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_exam_timetable_slot_view.g.dart';

/// UniversityExamTimetableSlotView
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [examPeriodId]
/// * [courseOfferingId]
/// * [examVenueId]
/// * [componentId]
/// * [examMode]
/// * [examDate] - Date-only column, sent as the UTC-midnight instant
/// * [startTime] - Time-of-day column, sent as an instant on 1970-01-01 UTC
/// * [endTime] - Time-of-day column, sent as an instant on 1970-01-01 UTC
/// * [schoolTimezone]
/// * [calendarId]
/// * [startInstant]
/// * [endInstant]
/// * [publishedAt]
/// * [publishedBy]
/// * [createdAt]
/// * [updatedAt]
@BuiltValue()
abstract class UniversityExamTimetableSlotView
    implements
        Built<
          UniversityExamTimetableSlotView,
          UniversityExamTimetableSlotViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'exam_period_id')
  String? get examPeriodId;

  @BuiltValueField(wireName: r'course_offering_id')
  String? get courseOfferingId;

  @BuiltValueField(wireName: r'exam_venue_id')
  String? get examVenueId;

  @BuiltValueField(wireName: r'component_id')
  String? get componentId;

  @BuiltValueField(wireName: r'exam_mode')
  String get examMode;

  /// Date-only column, sent as the UTC-midnight instant
  @BuiltValueField(wireName: r'exam_date')
  DateTime? get examDate;

  /// Time-of-day column, sent as an instant on 1970-01-01 UTC
  @BuiltValueField(wireName: r'start_time')
  DateTime? get startTime;

  /// Time-of-day column, sent as an instant on 1970-01-01 UTC
  @BuiltValueField(wireName: r'end_time')
  DateTime? get endTime;

  @BuiltValueField(wireName: r'school_timezone')
  String? get schoolTimezone;

  @BuiltValueField(wireName: r'calendar_id')
  String? get calendarId;

  @BuiltValueField(wireName: r'start_instant')
  DateTime? get startInstant;

  @BuiltValueField(wireName: r'end_instant')
  DateTime? get endInstant;

  @BuiltValueField(wireName: r'published_at')
  DateTime? get publishedAt;

  @BuiltValueField(wireName: r'published_by')
  String? get publishedBy;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime get updatedAt;

  UniversityExamTimetableSlotView._();

  factory UniversityExamTimetableSlotView([
    void updates(UniversityExamTimetableSlotViewBuilder b),
  ]) = _$UniversityExamTimetableSlotView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityExamTimetableSlotViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityExamTimetableSlotView> get serializer =>
      _$UniversityExamTimetableSlotViewSerializer();
}

class _$UniversityExamTimetableSlotViewSerializer
    implements PrimitiveSerializer<UniversityExamTimetableSlotView> {
  @override
  final Iterable<Type> types = const [
    UniversityExamTimetableSlotView,
    _$UniversityExamTimetableSlotView,
  ];

  @override
  final String wireName = r'UniversityExamTimetableSlotView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityExamTimetableSlotView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'exam_period_id';
    yield object.examPeriodId == null
        ? null
        : serializers.serialize(
            object.examPeriodId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'course_offering_id';
    yield object.courseOfferingId == null
        ? null
        : serializers.serialize(
            object.courseOfferingId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'exam_venue_id';
    yield object.examVenueId == null
        ? null
        : serializers.serialize(
            object.examVenueId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'component_id';
    yield object.componentId == null
        ? null
        : serializers.serialize(
            object.componentId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'exam_mode';
    yield serializers.serialize(
      object.examMode,
      specifiedType: const FullType(String),
    );
    yield r'exam_date';
    yield object.examDate == null
        ? null
        : serializers.serialize(
            object.examDate,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'start_time';
    yield object.startTime == null
        ? null
        : serializers.serialize(
            object.startTime,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'end_time';
    yield object.endTime == null
        ? null
        : serializers.serialize(
            object.endTime,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'school_timezone';
    yield object.schoolTimezone == null
        ? null
        : serializers.serialize(
            object.schoolTimezone,
            specifiedType: const FullType.nullable(String),
          );
    yield r'calendar_id';
    yield object.calendarId == null
        ? null
        : serializers.serialize(
            object.calendarId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'start_instant';
    yield object.startInstant == null
        ? null
        : serializers.serialize(
            object.startInstant,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'end_instant';
    yield object.endInstant == null
        ? null
        : serializers.serialize(
            object.endInstant,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'published_at';
    yield object.publishedAt == null
        ? null
        : serializers.serialize(
            object.publishedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'published_by';
    yield object.publishedBy == null
        ? null
        : serializers.serialize(
            object.publishedBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'updated_at';
    yield serializers.serialize(
      object.updatedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityExamTimetableSlotView object, {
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
    required UniversityExamTimetableSlotViewBuilder result,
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
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'exam_period_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.examPeriodId = valueDes;
          break;
        case r'course_offering_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.courseOfferingId = valueDes;
          break;
        case r'exam_venue_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.examVenueId = valueDes;
          break;
        case r'component_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.componentId = valueDes;
          break;
        case r'exam_mode':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.examMode = valueDes;
          break;
        case r'exam_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.examDate = valueDes;
          break;
        case r'start_time':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.startTime = valueDes;
          break;
        case r'end_time':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.endTime = valueDes;
          break;
        case r'school_timezone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.schoolTimezone = valueDes;
          break;
        case r'calendar_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.calendarId = valueDes;
          break;
        case r'start_instant':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.startInstant = valueDes;
          break;
        case r'end_instant':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.endInstant = valueDes;
          break;
        case r'published_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.publishedAt = valueDes;
          break;
        case r'published_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.publishedBy = valueDes;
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
        case r'updated_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.updatedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityExamTimetableSlotView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityExamTimetableSlotViewBuilder();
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
