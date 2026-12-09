//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_timetable_entry_dto.g.dart';

/// CreateTimetableEntryDto
///
/// Properties:
/// * [timetableId] - Timetable ID
/// * [classSectionId] - Class section ID
/// * [subjectId] - Subject ID
/// * [teacherId] - Teacher ID
/// * [periodNumber] - Period number (1-based)
/// * [dayOfWeek] - Day of week
/// * [startTime] - Start time (HH:MM)
/// * [endTime] - End time (HH:MM)
/// * [room] - Room/venue name
@BuiltValue()
abstract class CreateTimetableEntryDto
    implements Built<CreateTimetableEntryDto, CreateTimetableEntryDtoBuilder> {
  /// Timetable ID
  @BuiltValueField(wireName: r'timetable_id')
  String get timetableId;

  /// Class section ID
  @BuiltValueField(wireName: r'class_section_id')
  String get classSectionId;

  /// Subject ID
  @BuiltValueField(wireName: r'subject_id')
  String get subjectId;

  /// Teacher ID
  @BuiltValueField(wireName: r'teacher_id')
  String? get teacherId;

  /// Period number (1-based)
  @BuiltValueField(wireName: r'period_number')
  num get periodNumber;

  /// Day of week
  @BuiltValueField(wireName: r'day_of_week')
  CreateTimetableEntryDtoDayOfWeekEnum get dayOfWeek;
  // enum dayOfWeekEnum {  monday,  tuesday,  wednesday,  thursday,  friday,  saturday,  sunday,  };

  /// Start time (HH:MM)
  @BuiltValueField(wireName: r'start_time')
  String get startTime;

  /// End time (HH:MM)
  @BuiltValueField(wireName: r'end_time')
  String get endTime;

  /// Room/venue name
  @BuiltValueField(wireName: r'room')
  String? get room;

  CreateTimetableEntryDto._();

  factory CreateTimetableEntryDto([
    void updates(CreateTimetableEntryDtoBuilder b),
  ]) = _$CreateTimetableEntryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateTimetableEntryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateTimetableEntryDto> get serializer =>
      _$CreateTimetableEntryDtoSerializer();
}

class _$CreateTimetableEntryDtoSerializer
    implements PrimitiveSerializer<CreateTimetableEntryDto> {
  @override
  final Iterable<Type> types = const [
    CreateTimetableEntryDto,
    _$CreateTimetableEntryDto,
  ];

  @override
  final String wireName = r'CreateTimetableEntryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateTimetableEntryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'timetable_id';
    yield serializers.serialize(
      object.timetableId,
      specifiedType: const FullType(String),
    );
    yield r'class_section_id';
    yield serializers.serialize(
      object.classSectionId,
      specifiedType: const FullType(String),
    );
    yield r'subject_id';
    yield serializers.serialize(
      object.subjectId,
      specifiedType: const FullType(String),
    );
    if (object.teacherId != null) {
      yield r'teacher_id';
      yield serializers.serialize(
        object.teacherId,
        specifiedType: const FullType(String),
      );
    }
    yield r'period_number';
    yield serializers.serialize(
      object.periodNumber,
      specifiedType: const FullType(num),
    );
    yield r'day_of_week';
    yield serializers.serialize(
      object.dayOfWeek,
      specifiedType: const FullType(CreateTimetableEntryDtoDayOfWeekEnum),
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
    if (object.room != null) {
      yield r'room';
      yield serializers.serialize(
        object.room,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateTimetableEntryDto object, {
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
    required CreateTimetableEntryDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'timetable_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.timetableId = valueDes;
          break;
        case r'class_section_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.classSectionId = valueDes;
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
        case r'teacher_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.teacherId = valueDes;
          break;
        case r'period_number':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.periodNumber = valueDes;
          break;
        case r'day_of_week':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateTimetableEntryDtoDayOfWeekEnum,
                    ),
                  )
                  as CreateTimetableEntryDtoDayOfWeekEnum;
          result.dayOfWeek = valueDes;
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
        case r'room':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.room = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateTimetableEntryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateTimetableEntryDtoBuilder();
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

class CreateTimetableEntryDtoDayOfWeekEnum extends EnumClass {
  /// Day of week
  @BuiltValueEnumConst(wireName: r'monday')
  static const CreateTimetableEntryDtoDayOfWeekEnum monday =
      _$createTimetableEntryDtoDayOfWeekEnum_monday;

  /// Day of week
  @BuiltValueEnumConst(wireName: r'tuesday')
  static const CreateTimetableEntryDtoDayOfWeekEnum tuesday =
      _$createTimetableEntryDtoDayOfWeekEnum_tuesday;

  /// Day of week
  @BuiltValueEnumConst(wireName: r'wednesday')
  static const CreateTimetableEntryDtoDayOfWeekEnum wednesday =
      _$createTimetableEntryDtoDayOfWeekEnum_wednesday;

  /// Day of week
  @BuiltValueEnumConst(wireName: r'thursday')
  static const CreateTimetableEntryDtoDayOfWeekEnum thursday =
      _$createTimetableEntryDtoDayOfWeekEnum_thursday;

  /// Day of week
  @BuiltValueEnumConst(wireName: r'friday')
  static const CreateTimetableEntryDtoDayOfWeekEnum friday =
      _$createTimetableEntryDtoDayOfWeekEnum_friday;

  /// Day of week
  @BuiltValueEnumConst(wireName: r'saturday')
  static const CreateTimetableEntryDtoDayOfWeekEnum saturday =
      _$createTimetableEntryDtoDayOfWeekEnum_saturday;

  /// Day of week
  @BuiltValueEnumConst(wireName: r'sunday')
  static const CreateTimetableEntryDtoDayOfWeekEnum sunday =
      _$createTimetableEntryDtoDayOfWeekEnum_sunday;

  static Serializer<CreateTimetableEntryDtoDayOfWeekEnum> get serializer =>
      _$createTimetableEntryDtoDayOfWeekEnumSerializer;

  const CreateTimetableEntryDtoDayOfWeekEnum._(String name) : super(name);

  static BuiltSet<CreateTimetableEntryDtoDayOfWeekEnum> get values =>
      _$createTimetableEntryDtoDayOfWeekEnumValues;
  static CreateTimetableEntryDtoDayOfWeekEnum valueOf(String name) =>
      _$createTimetableEntryDtoDayOfWeekEnumValueOf(name);
}
