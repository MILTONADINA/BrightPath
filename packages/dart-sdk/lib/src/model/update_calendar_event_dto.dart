//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_calendar_event_dto.g.dart';

/// UpdateCalendarEventDto
///
/// Properties:
/// * [title] - Event title
/// * [description] - Event description
/// * [startDate] - Start date/time
/// * [endDate] - End date/time
/// * [type] - Event type
/// * [allDay] - Is this an all-day event
/// * [location] - Event location
/// * [metadata] - Additional metadata
/// * [meetingPlatform]
/// * [syncToCalendar]
/// * [reminderEnabled]
/// * [reminderHoursBefore]
@BuiltValue()
abstract class UpdateCalendarEventDto
    implements Built<UpdateCalendarEventDto, UpdateCalendarEventDtoBuilder> {
  /// Event title
  @BuiltValueField(wireName: r'title')
  String? get title;

  /// Event description
  @BuiltValueField(wireName: r'description')
  String? get description;

  /// Start date/time
  @BuiltValueField(wireName: r'startDate')
  String? get startDate;

  /// End date/time
  @BuiltValueField(wireName: r'endDate')
  String? get endDate;

  /// Event type
  @BuiltValueField(wireName: r'type')
  UpdateCalendarEventDtoTypeEnum? get type;
  // enum typeEnum {  academic,  holiday,  exam,  event,  meeting,  term_start,  term_end,  sports,  cultural,  custom,  assembly,  };

  /// Is this an all-day event
  @BuiltValueField(wireName: r'allDay')
  bool? get allDay;

  /// Event location
  @BuiltValueField(wireName: r'location')
  String? get location;

  /// Additional metadata
  @BuiltValueField(wireName: r'metadata')
  JsonObject? get metadata;

  @BuiltValueField(wireName: r'meetingPlatform')
  UpdateCalendarEventDtoMeetingPlatformEnum? get meetingPlatform;
  // enum meetingPlatformEnum {  google_meet,  zoom,  teams,  other,  };

  @BuiltValueField(wireName: r'syncToCalendar')
  bool? get syncToCalendar;

  @BuiltValueField(wireName: r'reminderEnabled')
  bool? get reminderEnabled;

  @BuiltValueField(wireName: r'reminderHoursBefore')
  num? get reminderHoursBefore;

  UpdateCalendarEventDto._();

  factory UpdateCalendarEventDto([
    void updates(UpdateCalendarEventDtoBuilder b),
  ]) = _$UpdateCalendarEventDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateCalendarEventDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateCalendarEventDto> get serializer =>
      _$UpdateCalendarEventDtoSerializer();
}

class _$UpdateCalendarEventDtoSerializer
    implements PrimitiveSerializer<UpdateCalendarEventDto> {
  @override
  final Iterable<Type> types = const [
    UpdateCalendarEventDto,
    _$UpdateCalendarEventDto,
  ];

  @override
  final String wireName = r'UpdateCalendarEventDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateCalendarEventDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.title != null) {
      yield r'title';
      yield serializers.serialize(
        object.title,
        specifiedType: const FullType(String),
      );
    }
    if (object.description != null) {
      yield r'description';
      yield serializers.serialize(
        object.description,
        specifiedType: const FullType(String),
      );
    }
    if (object.startDate != null) {
      yield r'startDate';
      yield serializers.serialize(
        object.startDate,
        specifiedType: const FullType(String),
      );
    }
    if (object.endDate != null) {
      yield r'endDate';
      yield serializers.serialize(
        object.endDate,
        specifiedType: const FullType(String),
      );
    }
    if (object.type != null) {
      yield r'type';
      yield serializers.serialize(
        object.type,
        specifiedType: const FullType(UpdateCalendarEventDtoTypeEnum),
      );
    }
    if (object.allDay != null) {
      yield r'allDay';
      yield serializers.serialize(
        object.allDay,
        specifiedType: const FullType(bool),
      );
    }
    if (object.location != null) {
      yield r'location';
      yield serializers.serialize(
        object.location,
        specifiedType: const FullType(String),
      );
    }
    if (object.metadata != null) {
      yield r'metadata';
      yield serializers.serialize(
        object.metadata,
        specifiedType: const FullType(JsonObject),
      );
    }
    if (object.meetingPlatform != null) {
      yield r'meetingPlatform';
      yield serializers.serialize(
        object.meetingPlatform,
        specifiedType: const FullType(
          UpdateCalendarEventDtoMeetingPlatformEnum,
        ),
      );
    }
    if (object.syncToCalendar != null) {
      yield r'syncToCalendar';
      yield serializers.serialize(
        object.syncToCalendar,
        specifiedType: const FullType(bool),
      );
    }
    if (object.reminderEnabled != null) {
      yield r'reminderEnabled';
      yield serializers.serialize(
        object.reminderEnabled,
        specifiedType: const FullType(bool),
      );
    }
    if (object.reminderHoursBefore != null) {
      yield r'reminderHoursBefore';
      yield serializers.serialize(
        object.reminderHoursBefore,
        specifiedType: const FullType(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateCalendarEventDto object, {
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
    required UpdateCalendarEventDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'title':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.title = valueDes;
          break;
        case r'description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.description = valueDes;
          break;
        case r'startDate':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.startDate = valueDes;
          break;
        case r'endDate':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.endDate = valueDes;
          break;
        case r'type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UpdateCalendarEventDtoTypeEnum,
                    ),
                  )
                  as UpdateCalendarEventDtoTypeEnum;
          result.type = valueDes;
          break;
        case r'allDay':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.allDay = valueDes;
          break;
        case r'location':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.location = valueDes;
          break;
        case r'metadata':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
          result.metadata = valueDes;
          break;
        case r'meetingPlatform':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UpdateCalendarEventDtoMeetingPlatformEnum,
                    ),
                  )
                  as UpdateCalendarEventDtoMeetingPlatformEnum;
          result.meetingPlatform = valueDes;
          break;
        case r'syncToCalendar':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.syncToCalendar = valueDes;
          break;
        case r'reminderEnabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.reminderEnabled = valueDes;
          break;
        case r'reminderHoursBefore':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.reminderHoursBefore = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateCalendarEventDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateCalendarEventDtoBuilder();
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

class UpdateCalendarEventDtoTypeEnum extends EnumClass {
  /// Event type
  @BuiltValueEnumConst(wireName: r'academic')
  static const UpdateCalendarEventDtoTypeEnum academic =
      _$updateCalendarEventDtoTypeEnum_academic;

  /// Event type
  @BuiltValueEnumConst(wireName: r'holiday')
  static const UpdateCalendarEventDtoTypeEnum holiday =
      _$updateCalendarEventDtoTypeEnum_holiday;

  /// Event type
  @BuiltValueEnumConst(wireName: r'exam')
  static const UpdateCalendarEventDtoTypeEnum exam =
      _$updateCalendarEventDtoTypeEnum_exam;

  /// Event type
  @BuiltValueEnumConst(wireName: r'event')
  static const UpdateCalendarEventDtoTypeEnum event =
      _$updateCalendarEventDtoTypeEnum_event;

  /// Event type
  @BuiltValueEnumConst(wireName: r'meeting')
  static const UpdateCalendarEventDtoTypeEnum meeting =
      _$updateCalendarEventDtoTypeEnum_meeting;

  /// Event type
  @BuiltValueEnumConst(wireName: r'term_start')
  static const UpdateCalendarEventDtoTypeEnum termStart =
      _$updateCalendarEventDtoTypeEnum_termStart;

  /// Event type
  @BuiltValueEnumConst(wireName: r'term_end')
  static const UpdateCalendarEventDtoTypeEnum termEnd =
      _$updateCalendarEventDtoTypeEnum_termEnd;

  /// Event type
  @BuiltValueEnumConst(wireName: r'sports')
  static const UpdateCalendarEventDtoTypeEnum sports =
      _$updateCalendarEventDtoTypeEnum_sports;

  /// Event type
  @BuiltValueEnumConst(wireName: r'cultural')
  static const UpdateCalendarEventDtoTypeEnum cultural =
      _$updateCalendarEventDtoTypeEnum_cultural;

  /// Event type
  @BuiltValueEnumConst(wireName: r'custom')
  static const UpdateCalendarEventDtoTypeEnum custom =
      _$updateCalendarEventDtoTypeEnum_custom;

  /// Event type
  @BuiltValueEnumConst(wireName: r'assembly')
  static const UpdateCalendarEventDtoTypeEnum assembly =
      _$updateCalendarEventDtoTypeEnum_assembly;

  static Serializer<UpdateCalendarEventDtoTypeEnum> get serializer =>
      _$updateCalendarEventDtoTypeEnumSerializer;

  const UpdateCalendarEventDtoTypeEnum._(String name) : super(name);

  static BuiltSet<UpdateCalendarEventDtoTypeEnum> get values =>
      _$updateCalendarEventDtoTypeEnumValues;
  static UpdateCalendarEventDtoTypeEnum valueOf(String name) =>
      _$updateCalendarEventDtoTypeEnumValueOf(name);
}

class UpdateCalendarEventDtoMeetingPlatformEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'google_meet')
  static const UpdateCalendarEventDtoMeetingPlatformEnum googleMeet =
      _$updateCalendarEventDtoMeetingPlatformEnum_googleMeet;
  @BuiltValueEnumConst(wireName: r'zoom')
  static const UpdateCalendarEventDtoMeetingPlatformEnum zoom =
      _$updateCalendarEventDtoMeetingPlatformEnum_zoom;
  @BuiltValueEnumConst(wireName: r'teams')
  static const UpdateCalendarEventDtoMeetingPlatformEnum teams =
      _$updateCalendarEventDtoMeetingPlatformEnum_teams;
  @BuiltValueEnumConst(wireName: r'other')
  static const UpdateCalendarEventDtoMeetingPlatformEnum other =
      _$updateCalendarEventDtoMeetingPlatformEnum_other;

  static Serializer<UpdateCalendarEventDtoMeetingPlatformEnum> get serializer =>
      _$updateCalendarEventDtoMeetingPlatformEnumSerializer;

  const UpdateCalendarEventDtoMeetingPlatformEnum._(String name) : super(name);

  static BuiltSet<UpdateCalendarEventDtoMeetingPlatformEnum> get values =>
      _$updateCalendarEventDtoMeetingPlatformEnumValues;
  static UpdateCalendarEventDtoMeetingPlatformEnum valueOf(String name) =>
      _$updateCalendarEventDtoMeetingPlatformEnumValueOf(name);
}
