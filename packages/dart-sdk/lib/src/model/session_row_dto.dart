//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:brightpath_api/src/model/activity_base_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'session_row_dto.g.dart';

/// SessionRowDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [activityId]
/// * [sessionDate]
/// * [sessionTime]
/// * [startTime]
/// * [endTime]
/// * [durationMinutes]
/// * [location]
/// * [description]
/// * [notes]
/// * [outcome]
/// * [status]
/// * [cancellationReason]
/// * [attendanceTaken]
/// * [attendancePresentCount]
/// * [attendanceTotalCount]
/// * [extraCurricularActivities] - The activity row (without counts)
/// * [createdAt]
/// * [updatedAt]
@BuiltValue()
abstract class SessionRowDto
    implements Built<SessionRowDto, SessionRowDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'activity_id')
  String get activityId;

  @BuiltValueField(wireName: r'session_date')
  Date get sessionDate;

  @BuiltValueField(wireName: r'session_time')
  String? get sessionTime;

  @BuiltValueField(wireName: r'start_time')
  String? get startTime;

  @BuiltValueField(wireName: r'end_time')
  String? get endTime;

  @BuiltValueField(wireName: r'duration_minutes')
  num? get durationMinutes;

  @BuiltValueField(wireName: r'location')
  String? get location;

  @BuiltValueField(wireName: r'description')
  String? get description;

  @BuiltValueField(wireName: r'notes')
  String? get notes;

  @BuiltValueField(wireName: r'outcome')
  String? get outcome;

  @BuiltValueField(wireName: r'status')
  String get status;

  @BuiltValueField(wireName: r'cancellation_reason')
  String? get cancellationReason;

  @BuiltValueField(wireName: r'attendance_taken')
  bool? get attendanceTaken;

  @BuiltValueField(wireName: r'attendance_present_count')
  num? get attendancePresentCount;

  @BuiltValueField(wireName: r'attendance_total_count')
  num? get attendanceTotalCount;

  /// The activity row (without counts)
  @BuiltValueField(wireName: r'extra_curricular_activities')
  ActivityBaseDto get extraCurricularActivities;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime get updatedAt;

  SessionRowDto._();

  factory SessionRowDto([void updates(SessionRowDtoBuilder b)]) =
      _$SessionRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SessionRowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SessionRowDto> get serializer =>
      _$SessionRowDtoSerializer();
}

class _$SessionRowDtoSerializer implements PrimitiveSerializer<SessionRowDto> {
  @override
  final Iterable<Type> types = const [SessionRowDto, _$SessionRowDto];

  @override
  final String wireName = r'SessionRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SessionRowDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'activity_id';
    yield serializers.serialize(
      object.activityId,
      specifiedType: const FullType(String),
    );
    yield r'session_date';
    yield serializers.serialize(
      object.sessionDate,
      specifiedType: const FullType(Date),
    );
    yield r'session_time';
    yield object.sessionTime == null
        ? null
        : serializers.serialize(
            object.sessionTime,
            specifiedType: const FullType.nullable(String),
          );
    yield r'start_time';
    yield object.startTime == null
        ? null
        : serializers.serialize(
            object.startTime,
            specifiedType: const FullType.nullable(String),
          );
    yield r'end_time';
    yield object.endTime == null
        ? null
        : serializers.serialize(
            object.endTime,
            specifiedType: const FullType.nullable(String),
          );
    yield r'duration_minutes';
    yield object.durationMinutes == null
        ? null
        : serializers.serialize(
            object.durationMinutes,
            specifiedType: const FullType.nullable(num),
          );
    yield r'location';
    yield object.location == null
        ? null
        : serializers.serialize(
            object.location,
            specifiedType: const FullType.nullable(String),
          );
    yield r'description';
    yield object.description == null
        ? null
        : serializers.serialize(
            object.description,
            specifiedType: const FullType.nullable(String),
          );
    yield r'notes';
    yield object.notes == null
        ? null
        : serializers.serialize(
            object.notes,
            specifiedType: const FullType.nullable(String),
          );
    yield r'outcome';
    yield object.outcome == null
        ? null
        : serializers.serialize(
            object.outcome,
            specifiedType: const FullType.nullable(String),
          );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(String),
    );
    yield r'cancellation_reason';
    yield object.cancellationReason == null
        ? null
        : serializers.serialize(
            object.cancellationReason,
            specifiedType: const FullType.nullable(String),
          );
    yield r'attendance_taken';
    yield object.attendanceTaken == null
        ? null
        : serializers.serialize(
            object.attendanceTaken,
            specifiedType: const FullType.nullable(bool),
          );
    yield r'attendance_present_count';
    yield object.attendancePresentCount == null
        ? null
        : serializers.serialize(
            object.attendancePresentCount,
            specifiedType: const FullType.nullable(num),
          );
    yield r'attendance_total_count';
    yield object.attendanceTotalCount == null
        ? null
        : serializers.serialize(
            object.attendanceTotalCount,
            specifiedType: const FullType.nullable(num),
          );
    yield r'extra_curricular_activities';
    yield serializers.serialize(
      object.extraCurricularActivities,
      specifiedType: const FullType(ActivityBaseDto),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'updated_at';
    yield serializers.serialize(
      object.updatedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SessionRowDto object, {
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
    required SessionRowDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'tenant_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.tenantId = valueDes;
          break;
        case r'activity_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.activityId = valueDes;
          break;
        case r'session_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(Date),
          ) as Date;
          result.sessionDate = valueDes;
          break;
        case r'session_time':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.sessionTime = valueDes;
          break;
        case r'start_time':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.startTime = valueDes;
          break;
        case r'end_time':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.endTime = valueDes;
          break;
        case r'duration_minutes':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(num),
          ) as num?;
          if (valueDes == null) continue;
          result.durationMinutes = valueDes;
          break;
        case r'location':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.location = valueDes;
          break;
        case r'description':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.description = valueDes;
          break;
        case r'notes':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.notes = valueDes;
          break;
        case r'outcome':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.outcome = valueDes;
          break;
        case r'status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.status = valueDes;
          break;
        case r'cancellation_reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.cancellationReason = valueDes;
          break;
        case r'attendance_taken':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(bool),
          ) as bool?;
          if (valueDes == null) continue;
          result.attendanceTaken = valueDes;
          break;
        case r'attendance_present_count':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(num),
          ) as num?;
          if (valueDes == null) continue;
          result.attendancePresentCount = valueDes;
          break;
        case r'attendance_total_count':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(num),
          ) as num?;
          if (valueDes == null) continue;
          result.attendanceTotalCount = valueDes;
          break;
        case r'extra_curricular_activities':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(ActivityBaseDto),
          ) as ActivityBaseDto;
          result.extraCurricularActivities.replace(valueDes);
          break;
        case r'created_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.createdAt = valueDes;
          break;
        case r'updated_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.updatedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SessionRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SessionRowDtoBuilder();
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
