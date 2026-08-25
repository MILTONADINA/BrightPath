//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_calendar_event_dto.g.dart';

/// CreateCalendarEventDto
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
abstract class CreateCalendarEventDto
    implements Built<CreateCalendarEventDto, CreateCalendarEventDtoBuilder> {
  /// Event title
  @BuiltValueField(wireName: r'title')
  String get title;

  /// Event description
  @BuiltValueField(wireName: r'description')
  String? get description;

  /// Start date/time
  @BuiltValueField(wireName: r'startDate')
  String get startDate;

  /// End date/time
  @BuiltValueField(wireName: r'endDate')
  String get endDate;

  /// Event type
  @BuiltValueField(wireName: r'type')
  CreateCalendarEventDtoTypeEnum? get type;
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
  CreateCalendarEventDtoMeetingPlatformEnum? get meetingPlatform;
  // enum meetingPlatformEnum {  google_meet,  zoom,  teams,  other,  };

  @BuiltValueField(wireName: r'syncToCalendar')
  bool? get syncToCalendar;

  @BuiltValueField(wireName: r'reminderEnabled')
  bool? get reminderEnabled;

  @BuiltValueField(wireName: r'reminderHoursBefore')
  num? get reminderHoursBefore;

  CreateCalendarEventDto._();

  factory CreateCalendarEventDto([
    void updates(CreateCalendarEventDtoBuilder b),
  ]) = _$CreateCalendarEventDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateCalendarEventDtoBuilder b) => b
    ..allDay = false
    ..syncToCalendar = false
    ..reminderEnabled = false
    ..reminderHoursBefore = 24;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateCalendarEventDto> get serializer =>
      _$CreateCalendarEventDtoSerializer();
}

class _$CreateCalendarEventDtoSerializer
    implements PrimitiveSerializer<CreateCalendarEventDto> {
  @override
  final Iterable<Type> types = const [
    CreateCalendarEventDto,
    _$CreateCalendarEventDto,
  ];

  @override
  final String wireName = r'CreateCalendarEventDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateCalendarEventDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'title';
    yield serializers.serialize(
      object.title,
      specifiedType: const FullType(String),
    );
    if (object.description != null) {
      yield r'description';
      yield serializers.serialize(
        object.description,
        specifiedType: const FullType(String),
      );
    }
    yield r'startDate';
    yield serializers.serialize(
      object.startDate,
      specifiedType: const FullType(String),
    );
    yield r'endDate';
    yield serializers.serialize(
      object.endDate,
      specifiedType: const FullType(String),
    );
    if (object.type != null) {
      yield r'type';
      yield serializers.serialize(
        object.type,
        specifiedType: const FullType(CreateCalendarEventDtoTypeEnum),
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
          CreateCalendarEventDtoMeetingPlatformEnum,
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
    CreateCalendarEventDto object, {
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
    required CreateCalendarEventDtoBuilder result,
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
                      CreateCalendarEventDtoTypeEnum,
                    ),
                  )
                  as CreateCalendarEventDtoTypeEnum;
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
                      CreateCalendarEventDtoMeetingPlatformEnum,
                    ),
                  )
                  as CreateCalendarEventDtoMeetingPlatformEnum;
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
  CreateCalendarEventDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateCalendarEventDtoBuilder();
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

class CreateCalendarEventDtoTypeEnum extends EnumClass {
  /// Event type
  @BuiltValueEnumConst(wireName: r'academic')
  static const CreateCalendarEventDtoTypeEnum academic =
      _$createCalendarEventDtoTypeEnum_academic;

  /// Event type
  @BuiltValueEnumConst(wireName: r'holiday')
  static const CreateCalendarEventDtoTypeEnum holiday =
      _$createCalendarEventDtoTypeEnum_holiday;

  /// Event type
  @BuiltValueEnumConst(wireName: r'exam')
  static const CreateCalendarEventDtoTypeEnum exam =
      _$createCalendarEventDtoTypeEnum_exam;

  /// Event type
  @BuiltValueEnumConst(wireName: r'event')
  static const CreateCalendarEventDtoTypeEnum event =
      _$createCalendarEventDtoTypeEnum_event;

  /// Event type
  @BuiltValueEnumConst(wireName: r'meeting')
  static const CreateCalendarEventDtoTypeEnum meeting =
      _$createCalendarEventDtoTypeEnum_meeting;

  /// Event type
  @BuiltValueEnumConst(wireName: r'term_start')
  static const CreateCalendarEventDtoTypeEnum termStart =
      _$createCalendarEventDtoTypeEnum_termStart;

  /// Event type
  @BuiltValueEnumConst(wireName: r'term_end')
  static const CreateCalendarEventDtoTypeEnum termEnd =
      _$createCalendarEventDtoTypeEnum_termEnd;

  /// Event type
  @BuiltValueEnumConst(wireName: r'sports')
  static const CreateCalendarEventDtoTypeEnum sports =
      _$createCalendarEventDtoTypeEnum_sports;

  /// Event type
  @BuiltValueEnumConst(wireName: r'cultural')
  static const CreateCalendarEventDtoTypeEnum cultural =
      _$createCalendarEventDtoTypeEnum_cultural;

  /// Event type
  @BuiltValueEnumConst(wireName: r'custom')
  static const CreateCalendarEventDtoTypeEnum custom =
      _$createCalendarEventDtoTypeEnum_custom;

  /// Event type
  @BuiltValueEnumConst(wireName: r'assembly')
  static const CreateCalendarEventDtoTypeEnum assembly =
      _$createCalendarEventDtoTypeEnum_assembly;

  static Serializer<CreateCalendarEventDtoTypeEnum> get serializer =>
      _$createCalendarEventDtoTypeEnumSerializer;

  const CreateCalendarEventDtoTypeEnum._(String name) : super(name);

  static BuiltSet<CreateCalendarEventDtoTypeEnum> get values =>
      _$createCalendarEventDtoTypeEnumValues;
  static CreateCalendarEventDtoTypeEnum valueOf(String name) =>
      _$createCalendarEventDtoTypeEnumValueOf(name);
}

class CreateCalendarEventDtoMeetingPlatformEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'google_meet')
  static const CreateCalendarEventDtoMeetingPlatformEnum googleMeet =
      _$createCalendarEventDtoMeetingPlatformEnum_googleMeet;
  @BuiltValueEnumConst(wireName: r'zoom')
  static const CreateCalendarEventDtoMeetingPlatformEnum zoom =
      _$createCalendarEventDtoMeetingPlatformEnum_zoom;
  @BuiltValueEnumConst(wireName: r'teams')
  static const CreateCalendarEventDtoMeetingPlatformEnum teams =
      _$createCalendarEventDtoMeetingPlatformEnum_teams;
  @BuiltValueEnumConst(wireName: r'other')
  static const CreateCalendarEventDtoMeetingPlatformEnum other =
      _$createCalendarEventDtoMeetingPlatformEnum_other;

  static Serializer<CreateCalendarEventDtoMeetingPlatformEnum> get serializer =>
      _$createCalendarEventDtoMeetingPlatformEnumSerializer;

  const CreateCalendarEventDtoMeetingPlatformEnum._(String name) : super(name);

  static BuiltSet<CreateCalendarEventDtoMeetingPlatformEnum> get values =>
      _$createCalendarEventDtoMeetingPlatformEnumValues;
  static CreateCalendarEventDtoMeetingPlatformEnum valueOf(String name) =>
      _$createCalendarEventDtoMeetingPlatformEnumValueOf(name);
}
