//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/activity_count_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'activity_row_dto.g.dart';

/// ActivityRowDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [organizationId]
/// * [activityName]
/// * [activityType]
/// * [description]
/// * [coordinatorId]
/// * [meetingSchedule]
/// * [location]
/// * [maxMembers]
/// * [currentMembersCount]
/// * [academicYearId]
/// * [status]
/// * [createdAt]
/// * [updatedAt]
/// * [count]
@BuiltValue()
abstract class ActivityRowDto
    implements Built<ActivityRowDto, ActivityRowDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'activity_name')
  String get activityName;

  @BuiltValueField(wireName: r'activity_type')
  String get activityType;

  @BuiltValueField(wireName: r'description')
  String? get description;

  @BuiltValueField(wireName: r'coordinator_id')
  String? get coordinatorId;

  @BuiltValueField(wireName: r'meeting_schedule')
  String? get meetingSchedule;

  @BuiltValueField(wireName: r'location')
  String? get location;

  @BuiltValueField(wireName: r'max_members')
  num? get maxMembers;

  @BuiltValueField(wireName: r'current_members_count')
  num? get currentMembersCount;

  @BuiltValueField(wireName: r'academic_year_id')
  String? get academicYearId;

  @BuiltValueField(wireName: r'status')
  String? get status;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime get updatedAt;

  @BuiltValueField(wireName: r'_count')
  ActivityCountDto get count;

  ActivityRowDto._();

  factory ActivityRowDto([void updates(ActivityRowDtoBuilder b)]) =
      _$ActivityRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ActivityRowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ActivityRowDto> get serializer =>
      _$ActivityRowDtoSerializer();
}

class _$ActivityRowDtoSerializer
    implements PrimitiveSerializer<ActivityRowDto> {
  @override
  final Iterable<Type> types = const [ActivityRowDto, _$ActivityRowDto];

  @override
  final String wireName = r'ActivityRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ActivityRowDto object, {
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
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'activity_name';
    yield serializers.serialize(
      object.activityName,
      specifiedType: const FullType(String),
    );
    yield r'activity_type';
    yield serializers.serialize(
      object.activityType,
      specifiedType: const FullType(String),
    );
    yield r'description';
    yield object.description == null
        ? null
        : serializers.serialize(
            object.description,
            specifiedType: const FullType.nullable(String),
          );
    yield r'coordinator_id';
    yield object.coordinatorId == null
        ? null
        : serializers.serialize(
            object.coordinatorId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'meeting_schedule';
    yield object.meetingSchedule == null
        ? null
        : serializers.serialize(
            object.meetingSchedule,
            specifiedType: const FullType.nullable(String),
          );
    yield r'location';
    yield object.location == null
        ? null
        : serializers.serialize(
            object.location,
            specifiedType: const FullType.nullable(String),
          );
    yield r'max_members';
    yield object.maxMembers == null
        ? null
        : serializers.serialize(
            object.maxMembers,
            specifiedType: const FullType.nullable(num),
          );
    yield r'current_members_count';
    yield object.currentMembersCount == null
        ? null
        : serializers.serialize(
            object.currentMembersCount,
            specifiedType: const FullType.nullable(num),
          );
    yield r'academic_year_id';
    yield object.academicYearId == null
        ? null
        : serializers.serialize(
            object.academicYearId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'status';
    yield object.status == null
        ? null
        : serializers.serialize(
            object.status,
            specifiedType: const FullType.nullable(String),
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
    yield r'_count';
    yield serializers.serialize(
      object.count,
      specifiedType: const FullType(ActivityCountDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ActivityRowDto object, {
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
    required ActivityRowDtoBuilder result,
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
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'activity_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.activityName = valueDes;
          break;
        case r'activity_type':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.activityType = valueDes;
          break;
        case r'description':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.description = valueDes;
          break;
        case r'coordinator_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.coordinatorId = valueDes;
          break;
        case r'meeting_schedule':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.meetingSchedule = valueDes;
          break;
        case r'location':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.location = valueDes;
          break;
        case r'max_members':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(num),
          ) as num?;
          if (valueDes == null) continue;
          result.maxMembers = valueDes;
          break;
        case r'current_members_count':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(num),
          ) as num?;
          if (valueDes == null) continue;
          result.currentMembersCount = valueDes;
          break;
        case r'academic_year_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.academicYearId = valueDes;
          break;
        case r'status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.status = valueDes;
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
        case r'_count':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(ActivityCountDto),
          ) as ActivityCountDto;
          result.count.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ActivityRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ActivityRowDtoBuilder();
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
