//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/session_attendee_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_session_attendance_dto.g.dart';

/// RecordSessionAttendanceDto
///
/// Properties:
/// * [attendees] - Attendance records (max 500)
@BuiltValue()
abstract class RecordSessionAttendanceDto
    implements
        Built<RecordSessionAttendanceDto, RecordSessionAttendanceDtoBuilder> {
  /// Attendance records (max 500)
  @BuiltValueField(wireName: r'attendees')
  BuiltList<SessionAttendeeDto> get attendees;

  RecordSessionAttendanceDto._();

  factory RecordSessionAttendanceDto([
    void updates(RecordSessionAttendanceDtoBuilder b),
  ]) = _$RecordSessionAttendanceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordSessionAttendanceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordSessionAttendanceDto> get serializer =>
      _$RecordSessionAttendanceDtoSerializer();
}

class _$RecordSessionAttendanceDtoSerializer
    implements PrimitiveSerializer<RecordSessionAttendanceDto> {
  @override
  final Iterable<Type> types = const [
    RecordSessionAttendanceDto,
    _$RecordSessionAttendanceDto,
  ];

  @override
  final String wireName = r'RecordSessionAttendanceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordSessionAttendanceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'attendees';
    yield serializers.serialize(
      object.attendees,
      specifiedType: const FullType(BuiltList, [FullType(SessionAttendeeDto)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordSessionAttendanceDto object, {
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
    required RecordSessionAttendanceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'attendees':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(SessionAttendeeDto),
                    ]),
                  )
                  as BuiltList<SessionAttendeeDto>;
          result.attendees.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordSessionAttendanceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordSessionAttendanceDtoBuilder();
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
