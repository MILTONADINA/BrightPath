//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'replace_timetable_entry_dto.g.dart';

/// ReplaceTimetableEntryDto
///
/// Properties:
/// * [classSectionId] - Class section ID
/// * [subjectId] - Subject ID
/// * [teacherId] - Teacher ID
/// * [periodNumber] - Period number (1-based)
/// * [dayOfWeek] - Day of week
/// * [startTime] - Start time (HH:MM)
/// * [endTime] - End time (HH:MM)
/// * [room] - Room/venue name
@BuiltValue()
abstract class ReplaceTimetableEntryDto
    implements
        Built<ReplaceTimetableEntryDto, ReplaceTimetableEntryDtoBuilder> {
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
  ReplaceTimetableEntryDtoDayOfWeekEnum get dayOfWeek;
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

  ReplaceTimetableEntryDto._();

  factory ReplaceTimetableEntryDto([
    void updates(ReplaceTimetableEntryDtoBuilder b),
  ]) = _$ReplaceTimetableEntryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ReplaceTimetableEntryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ReplaceTimetableEntryDto> get serializer =>
      _$ReplaceTimetableEntryDtoSerializer();
}

class _$ReplaceTimetableEntryDtoSerializer
    implements PrimitiveSerializer<ReplaceTimetableEntryDto> {
  @override
  final Iterable<Type> types = const [
    ReplaceTimetableEntryDto,
    _$ReplaceTimetableEntryDto,
  ];

  @override
  final String wireName = r'ReplaceTimetableEntryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ReplaceTimetableEntryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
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
      specifiedType: const FullType(ReplaceTimetableEntryDtoDayOfWeekEnum),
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
    ReplaceTimetableEntryDto object, {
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
    required ReplaceTimetableEntryDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
                      ReplaceTimetableEntryDtoDayOfWeekEnum,
                    ),
                  )
                  as ReplaceTimetableEntryDtoDayOfWeekEnum;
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
  ReplaceTimetableEntryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ReplaceTimetableEntryDtoBuilder();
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

class ReplaceTimetableEntryDtoDayOfWeekEnum extends EnumClass {
  /// Day of week
  @BuiltValueEnumConst(wireName: r'monday')
  static const ReplaceTimetableEntryDtoDayOfWeekEnum monday =
      _$replaceTimetableEntryDtoDayOfWeekEnum_monday;

  /// Day of week
  @BuiltValueEnumConst(wireName: r'tuesday')
  static const ReplaceTimetableEntryDtoDayOfWeekEnum tuesday =
      _$replaceTimetableEntryDtoDayOfWeekEnum_tuesday;

  /// Day of week
  @BuiltValueEnumConst(wireName: r'wednesday')
  static const ReplaceTimetableEntryDtoDayOfWeekEnum wednesday =
      _$replaceTimetableEntryDtoDayOfWeekEnum_wednesday;

  /// Day of week
  @BuiltValueEnumConst(wireName: r'thursday')
  static const ReplaceTimetableEntryDtoDayOfWeekEnum thursday =
      _$replaceTimetableEntryDtoDayOfWeekEnum_thursday;

  /// Day of week
  @BuiltValueEnumConst(wireName: r'friday')
  static const ReplaceTimetableEntryDtoDayOfWeekEnum friday =
      _$replaceTimetableEntryDtoDayOfWeekEnum_friday;

  /// Day of week
  @BuiltValueEnumConst(wireName: r'saturday')
  static const ReplaceTimetableEntryDtoDayOfWeekEnum saturday =
      _$replaceTimetableEntryDtoDayOfWeekEnum_saturday;

  /// Day of week
  @BuiltValueEnumConst(wireName: r'sunday')
  static const ReplaceTimetableEntryDtoDayOfWeekEnum sunday =
      _$replaceTimetableEntryDtoDayOfWeekEnum_sunday;

  static Serializer<ReplaceTimetableEntryDtoDayOfWeekEnum> get serializer =>
      _$replaceTimetableEntryDtoDayOfWeekEnumSerializer;

  const ReplaceTimetableEntryDtoDayOfWeekEnum._(String name) : super(name);

  static BuiltSet<ReplaceTimetableEntryDtoDayOfWeekEnum> get values =>
      _$replaceTimetableEntryDtoDayOfWeekEnumValues;
  static ReplaceTimetableEntryDtoDayOfWeekEnum valueOf(String name) =>
      _$replaceTimetableEntryDtoDayOfWeekEnumValueOf(name);
}
