//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_timetable_entry_dto.g.dart';

/// UpdateTimetableEntryDto
///
/// Properties:
/// * [subjectId] - Subject ID
/// * [teacherId] - Teacher ID
/// * [dayOfWeek] - Day of week
/// * [startTime] - Start time (HH:MM)
/// * [endTime] - End time (HH:MM)
/// * [room] - Room/venue name
@BuiltValue()
abstract class UpdateTimetableEntryDto
    implements Built<UpdateTimetableEntryDto, UpdateTimetableEntryDtoBuilder> {
  /// Subject ID
  @BuiltValueField(wireName: r'subject_id')
  String? get subjectId;

  /// Teacher ID
  @BuiltValueField(wireName: r'teacher_id')
  String? get teacherId;

  /// Day of week
  @BuiltValueField(wireName: r'day_of_week')
  String? get dayOfWeek;

  /// Start time (HH:MM)
  @BuiltValueField(wireName: r'start_time')
  String? get startTime;

  /// End time (HH:MM)
  @BuiltValueField(wireName: r'end_time')
  String? get endTime;

  /// Room/venue name
  @BuiltValueField(wireName: r'room')
  String? get room;

  UpdateTimetableEntryDto._();

  factory UpdateTimetableEntryDto([
    void updates(UpdateTimetableEntryDtoBuilder b),
  ]) = _$UpdateTimetableEntryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateTimetableEntryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateTimetableEntryDto> get serializer =>
      _$UpdateTimetableEntryDtoSerializer();
}

class _$UpdateTimetableEntryDtoSerializer
    implements PrimitiveSerializer<UpdateTimetableEntryDto> {
  @override
  final Iterable<Type> types = const [
    UpdateTimetableEntryDto,
    _$UpdateTimetableEntryDto,
  ];

  @override
  final String wireName = r'UpdateTimetableEntryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateTimetableEntryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.subjectId != null) {
      yield r'subject_id';
      yield serializers.serialize(
        object.subjectId,
        specifiedType: const FullType(String),
      );
    }
    if (object.teacherId != null) {
      yield r'teacher_id';
      yield serializers.serialize(
        object.teacherId,
        specifiedType: const FullType(String),
      );
    }
    if (object.dayOfWeek != null) {
      yield r'day_of_week';
      yield serializers.serialize(
        object.dayOfWeek,
        specifiedType: const FullType(String),
      );
    }
    if (object.startTime != null) {
      yield r'start_time';
      yield serializers.serialize(
        object.startTime,
        specifiedType: const FullType(String),
      );
    }
    if (object.endTime != null) {
      yield r'end_time';
      yield serializers.serialize(
        object.endTime,
        specifiedType: const FullType(String),
      );
    }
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
    UpdateTimetableEntryDto object, {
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
    required UpdateTimetableEntryDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
        case r'day_of_week':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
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
  UpdateTimetableEntryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateTimetableEntryDtoBuilder();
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
