//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_daily_report_dto.g.dart';

/// CreateDailyReportDto
///
/// Properties:
/// * [studentId] - Student identifier
/// * [reportDate] - Report date in ISO 8601 format
/// * [mood] - Student mood
/// * [activities] - Activities description
/// * [notes] - General notes
/// * [activitiesSummary] - Summary of activities
/// * [learningHighlights] - Learning highlights
/// * [areasToWorkOn] - Areas that need improvement
/// * [bathroomNotes] - Bathroom notes
/// * [napSummary] - Nap summary
/// * [mealSummary] - Meal summary
/// * [teacherNotes] - Teacher notes
/// * [sentToParent] - Whether report was sent to parent
@BuiltValue()
abstract class CreateDailyReportDto
    implements Built<CreateDailyReportDto, CreateDailyReportDtoBuilder> {
  /// Student identifier
  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  /// Report date in ISO 8601 format
  @BuiltValueField(wireName: r'report_date')
  String get reportDate;

  /// Student mood
  @BuiltValueField(wireName: r'mood')
  String? get mood;

  /// Activities description
  @BuiltValueField(wireName: r'activities')
  String? get activities;

  /// General notes
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  /// Summary of activities
  @BuiltValueField(wireName: r'activities_summary')
  String? get activitiesSummary;

  /// Learning highlights
  @BuiltValueField(wireName: r'learning_highlights')
  String? get learningHighlights;

  /// Areas that need improvement
  @BuiltValueField(wireName: r'areas_to_work_on')
  String? get areasToWorkOn;

  /// Bathroom notes
  @BuiltValueField(wireName: r'bathroom_notes')
  String? get bathroomNotes;

  /// Nap summary
  @BuiltValueField(wireName: r'nap_summary')
  String? get napSummary;

  /// Meal summary
  @BuiltValueField(wireName: r'meal_summary')
  String? get mealSummary;

  /// Teacher notes
  @BuiltValueField(wireName: r'teacher_notes')
  String? get teacherNotes;

  /// Whether report was sent to parent
  @BuiltValueField(wireName: r'sent_to_parent')
  bool? get sentToParent;

  CreateDailyReportDto._();

  factory CreateDailyReportDto([void updates(CreateDailyReportDtoBuilder b)]) =
      _$CreateDailyReportDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateDailyReportDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateDailyReportDto> get serializer =>
      _$CreateDailyReportDtoSerializer();
}

class _$CreateDailyReportDtoSerializer
    implements PrimitiveSerializer<CreateDailyReportDto> {
  @override
  final Iterable<Type> types = const [
    CreateDailyReportDto,
    _$CreateDailyReportDto,
  ];

  @override
  final String wireName = r'CreateDailyReportDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateDailyReportDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'report_date';
    yield serializers.serialize(
      object.reportDate,
      specifiedType: const FullType(String),
    );
    if (object.mood != null) {
      yield r'mood';
      yield serializers.serialize(
        object.mood,
        specifiedType: const FullType(String),
      );
    }
    if (object.activities != null) {
      yield r'activities';
      yield serializers.serialize(
        object.activities,
        specifiedType: const FullType(String),
      );
    }
    if (object.notes != null) {
      yield r'notes';
      yield serializers.serialize(
        object.notes,
        specifiedType: const FullType(String),
      );
    }
    if (object.activitiesSummary != null) {
      yield r'activities_summary';
      yield serializers.serialize(
        object.activitiesSummary,
        specifiedType: const FullType(String),
      );
    }
    if (object.learningHighlights != null) {
      yield r'learning_highlights';
      yield serializers.serialize(
        object.learningHighlights,
        specifiedType: const FullType(String),
      );
    }
    if (object.areasToWorkOn != null) {
      yield r'areas_to_work_on';
      yield serializers.serialize(
        object.areasToWorkOn,
        specifiedType: const FullType(String),
      );
    }
    if (object.bathroomNotes != null) {
      yield r'bathroom_notes';
      yield serializers.serialize(
        object.bathroomNotes,
        specifiedType: const FullType(String),
      );
    }
    if (object.napSummary != null) {
      yield r'nap_summary';
      yield serializers.serialize(
        object.napSummary,
        specifiedType: const FullType(String),
      );
    }
    if (object.mealSummary != null) {
      yield r'meal_summary';
      yield serializers.serialize(
        object.mealSummary,
        specifiedType: const FullType(String),
      );
    }
    if (object.teacherNotes != null) {
      yield r'teacher_notes';
      yield serializers.serialize(
        object.teacherNotes,
        specifiedType: const FullType(String),
      );
    }
    if (object.sentToParent != null) {
      yield r'sent_to_parent';
      yield serializers.serialize(
        object.sentToParent,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateDailyReportDto object, {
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
    required CreateDailyReportDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'report_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reportDate = valueDes;
          break;
        case r'mood':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.mood = valueDes;
          break;
        case r'activities':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.activities = valueDes;
          break;
        case r'notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.notes = valueDes;
          break;
        case r'activities_summary':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.activitiesSummary = valueDes;
          break;
        case r'learning_highlights':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learningHighlights = valueDes;
          break;
        case r'areas_to_work_on':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.areasToWorkOn = valueDes;
          break;
        case r'bathroom_notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.bathroomNotes = valueDes;
          break;
        case r'nap_summary':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.napSummary = valueDes;
          break;
        case r'meal_summary':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.mealSummary = valueDes;
          break;
        case r'teacher_notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.teacherNotes = valueDes;
          break;
        case r'sent_to_parent':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.sentToParent = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateDailyReportDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateDailyReportDtoBuilder();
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
