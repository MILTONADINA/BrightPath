//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_attendance_draft_session_dto.g.dart';

/// TertiaryAttendanceDraftSessionDto
///
/// Properties:
/// * [sessionKind] - Session kind defined by the approved session policy
/// * [startsAt] - Canonical start instant
/// * [endsAt] - Canonical end instant
/// * [timezone] - IANA school timezone
/// * [calendarVersion] - Academic calendar version
/// * [roomId] - Stable school-scoped room/resource id; a label is never identity
/// * [staffAssignmentId] - Stable staff-assignment reference
/// * [staffId] - Assigned staff member
@BuiltValue()
abstract class TertiaryAttendanceDraftSessionDto
    implements
        Built<
          TertiaryAttendanceDraftSessionDto,
          TertiaryAttendanceDraftSessionDtoBuilder
        > {
  /// Session kind defined by the approved session policy
  @BuiltValueField(wireName: r'session_kind')
  String get sessionKind;

  /// Canonical start instant
  @BuiltValueField(wireName: r'starts_at')
  DateTime get startsAt;

  /// Canonical end instant
  @BuiltValueField(wireName: r'ends_at')
  DateTime get endsAt;

  /// IANA school timezone
  @BuiltValueField(wireName: r'timezone')
  String get timezone;

  /// Academic calendar version
  @BuiltValueField(wireName: r'calendar_version')
  String get calendarVersion;

  /// Stable school-scoped room/resource id; a label is never identity
  @BuiltValueField(wireName: r'room_id')
  String? get roomId;

  /// Stable staff-assignment reference
  @BuiltValueField(wireName: r'staff_assignment_id')
  String get staffAssignmentId;

  /// Assigned staff member
  @BuiltValueField(wireName: r'staff_id')
  String get staffId;

  TertiaryAttendanceDraftSessionDto._();

  factory TertiaryAttendanceDraftSessionDto([
    void updates(TertiaryAttendanceDraftSessionDtoBuilder b),
  ]) = _$TertiaryAttendanceDraftSessionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryAttendanceDraftSessionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryAttendanceDraftSessionDto> get serializer =>
      _$TertiaryAttendanceDraftSessionDtoSerializer();
}

class _$TertiaryAttendanceDraftSessionDtoSerializer
    implements PrimitiveSerializer<TertiaryAttendanceDraftSessionDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryAttendanceDraftSessionDto,
    _$TertiaryAttendanceDraftSessionDto,
  ];

  @override
  final String wireName = r'TertiaryAttendanceDraftSessionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryAttendanceDraftSessionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'session_kind';
    yield serializers.serialize(
      object.sessionKind,
      specifiedType: const FullType(String),
    );
    yield r'starts_at';
    yield serializers.serialize(
      object.startsAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'ends_at';
    yield serializers.serialize(
      object.endsAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'timezone';
    yield serializers.serialize(
      object.timezone,
      specifiedType: const FullType(String),
    );
    yield r'calendar_version';
    yield serializers.serialize(
      object.calendarVersion,
      specifiedType: const FullType(String),
    );
    if (object.roomId != null) {
      yield r'room_id';
      yield serializers.serialize(
        object.roomId,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'staff_assignment_id';
    yield serializers.serialize(
      object.staffAssignmentId,
      specifiedType: const FullType(String),
    );
    yield r'staff_id';
    yield serializers.serialize(
      object.staffId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryAttendanceDraftSessionDto object, {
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
    required TertiaryAttendanceDraftSessionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'session_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sessionKind = valueDes;
          break;
        case r'starts_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.startsAt = valueDes;
          break;
        case r'ends_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.endsAt = valueDes;
          break;
        case r'timezone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.timezone = valueDes;
          break;
        case r'calendar_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.calendarVersion = valueDes;
          break;
        case r'room_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.roomId = valueDes;
          break;
        case r'staff_assignment_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.staffAssignmentId = valueDes;
          break;
        case r'staff_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.staffId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryAttendanceDraftSessionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryAttendanceDraftSessionDtoBuilder();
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
