//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_attendance_session_view_dto.g.dart';

/// TertiaryAttendanceSessionViewDto
///
/// Properties:
/// * [sessionId]
/// * [batchId]
/// * [publicationVersion]
/// * [offeringId]
/// * [periodId]
/// * [startsAt]
/// * [endsAt]
/// * [durationMinutes] - Derived from the interval; never stored
/// * [timezone]
/// * [calendarVersion]
/// * [roomId]
/// * [state] - Lifecycle state from the session policy
@BuiltValue()
abstract class TertiaryAttendanceSessionViewDto
    implements
        Built<
          TertiaryAttendanceSessionViewDto,
          TertiaryAttendanceSessionViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'session_id')
  String get sessionId;

  @BuiltValueField(wireName: r'batch_id')
  String get batchId;

  @BuiltValueField(wireName: r'publication_version')
  num get publicationVersion;

  @BuiltValueField(wireName: r'offering_id')
  String get offeringId;

  @BuiltValueField(wireName: r'period_id')
  String get periodId;

  @BuiltValueField(wireName: r'starts_at')
  DateTime get startsAt;

  @BuiltValueField(wireName: r'ends_at')
  DateTime get endsAt;

  /// Derived from the interval; never stored
  @BuiltValueField(wireName: r'duration_minutes')
  num get durationMinutes;

  @BuiltValueField(wireName: r'timezone')
  String get timezone;

  @BuiltValueField(wireName: r'calendar_version')
  String get calendarVersion;

  @BuiltValueField(wireName: r'room_id')
  String? get roomId;

  /// Lifecycle state from the session policy
  @BuiltValueField(wireName: r'state')
  String get state;

  TertiaryAttendanceSessionViewDto._();

  factory TertiaryAttendanceSessionViewDto([
    void updates(TertiaryAttendanceSessionViewDtoBuilder b),
  ]) = _$TertiaryAttendanceSessionViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryAttendanceSessionViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryAttendanceSessionViewDto> get serializer =>
      _$TertiaryAttendanceSessionViewDtoSerializer();
}

class _$TertiaryAttendanceSessionViewDtoSerializer
    implements PrimitiveSerializer<TertiaryAttendanceSessionViewDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryAttendanceSessionViewDto,
    _$TertiaryAttendanceSessionViewDto,
  ];

  @override
  final String wireName = r'TertiaryAttendanceSessionViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryAttendanceSessionViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'session_id';
    yield serializers.serialize(
      object.sessionId,
      specifiedType: const FullType(String),
    );
    yield r'batch_id';
    yield serializers.serialize(
      object.batchId,
      specifiedType: const FullType(String),
    );
    yield r'publication_version';
    yield serializers.serialize(
      object.publicationVersion,
      specifiedType: const FullType(num),
    );
    yield r'offering_id';
    yield serializers.serialize(
      object.offeringId,
      specifiedType: const FullType(String),
    );
    yield r'period_id';
    yield serializers.serialize(
      object.periodId,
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
    yield r'duration_minutes';
    yield serializers.serialize(
      object.durationMinutes,
      specifiedType: const FullType(num),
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
    yield r'room_id';
    yield object.roomId == null
        ? null
        : serializers.serialize(
            object.roomId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryAttendanceSessionViewDto object, {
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
    required TertiaryAttendanceSessionViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'session_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sessionId = valueDes;
          break;
        case r'batch_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.batchId = valueDes;
          break;
        case r'publication_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.publicationVersion = valueDes;
          break;
        case r'offering_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.offeringId = valueDes;
          break;
        case r'period_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.periodId = valueDes;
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
        case r'duration_minutes':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.durationMinutes = valueDes;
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
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.state = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryAttendanceSessionViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryAttendanceSessionViewDtoBuilder();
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
