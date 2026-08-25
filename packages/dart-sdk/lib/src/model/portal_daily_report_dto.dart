//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'portal_daily_report_dto.g.dart';

/// PortalDailyReportDto
///
/// Properties:
/// * [date] - Report date (ISO 8601)
/// * [mood] - Student mood
/// * [highlights] - Learning highlights
/// * [areasToWorkOn] - Areas to work on
/// * [teacherNotes] - Teacher notes
/// * [mealsSummary] - Meals summary
/// * [napSummary] - Nap summary
/// * [bathroomNotes] - Bathroom notes
@BuiltValue()
abstract class PortalDailyReportDto
    implements Built<PortalDailyReportDto, PortalDailyReportDtoBuilder> {
  /// Report date (ISO 8601)
  @BuiltValueField(wireName: r'date')
  String get date;

  /// Student mood
  @BuiltValueField(wireName: r'mood')
  String? get mood;

  /// Learning highlights
  @BuiltValueField(wireName: r'highlights')
  String? get highlights;

  /// Areas to work on
  @BuiltValueField(wireName: r'areas_to_work_on')
  String? get areasToWorkOn;

  /// Teacher notes
  @BuiltValueField(wireName: r'teacher_notes')
  String? get teacherNotes;

  /// Meals summary
  @BuiltValueField(wireName: r'meals_summary')
  String? get mealsSummary;

  /// Nap summary
  @BuiltValueField(wireName: r'nap_summary')
  String? get napSummary;

  /// Bathroom notes
  @BuiltValueField(wireName: r'bathroom_notes')
  String? get bathroomNotes;

  PortalDailyReportDto._();

  factory PortalDailyReportDto([void updates(PortalDailyReportDtoBuilder b)]) =
      _$PortalDailyReportDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PortalDailyReportDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PortalDailyReportDto> get serializer =>
      _$PortalDailyReportDtoSerializer();
}

class _$PortalDailyReportDtoSerializer
    implements PrimitiveSerializer<PortalDailyReportDto> {
  @override
  final Iterable<Type> types = const [
    PortalDailyReportDto,
    _$PortalDailyReportDto,
  ];

  @override
  final String wireName = r'PortalDailyReportDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PortalDailyReportDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'date';
    yield serializers.serialize(
      object.date,
      specifiedType: const FullType(String),
    );
    if (object.mood != null) {
      yield r'mood';
      yield serializers.serialize(
        object.mood,
        specifiedType: const FullType(String),
      );
    }
    if (object.highlights != null) {
      yield r'highlights';
      yield serializers.serialize(
        object.highlights,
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
    if (object.teacherNotes != null) {
      yield r'teacher_notes';
      yield serializers.serialize(
        object.teacherNotes,
        specifiedType: const FullType(String),
      );
    }
    if (object.mealsSummary != null) {
      yield r'meals_summary';
      yield serializers.serialize(
        object.mealsSummary,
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
    if (object.bathroomNotes != null) {
      yield r'bathroom_notes';
      yield serializers.serialize(
        object.bathroomNotes,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    PortalDailyReportDto object, {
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
    required PortalDailyReportDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.date = valueDes;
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
        case r'highlights':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.highlights = valueDes;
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
        case r'teacher_notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.teacherNotes = valueDes;
          break;
        case r'meals_summary':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.mealsSummary = valueDes;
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
        case r'bathroom_notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.bathroomNotes = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PortalDailyReportDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PortalDailyReportDtoBuilder();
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
