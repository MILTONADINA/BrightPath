//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_activity_dto.g.dart';

/// UpdateActivityDto
///
/// Properties:
/// * [activityName] - Activity name
/// * [activityType] - Activity type/category
/// * [description] - Description
/// * [coordinatorId] - Coordinator (staff) ID
/// * [meetingSchedule] - Meeting schedule
/// * [location] - Location/venue
/// * [status] - Status
/// * [maxMembers] - Max members
@BuiltValue()
abstract class UpdateActivityDto
    implements Built<UpdateActivityDto, UpdateActivityDtoBuilder> {
  /// Activity name
  @BuiltValueField(wireName: r'activity_name')
  String? get activityName;

  /// Activity type/category
  @BuiltValueField(wireName: r'activity_type')
  String? get activityType;

  /// Description
  @BuiltValueField(wireName: r'description')
  String? get description;

  /// Coordinator (staff) ID
  @BuiltValueField(wireName: r'coordinator_id')
  String? get coordinatorId;

  /// Meeting schedule
  @BuiltValueField(wireName: r'meeting_schedule')
  String? get meetingSchedule;

  /// Location/venue
  @BuiltValueField(wireName: r'location')
  String? get location;

  /// Status
  @BuiltValueField(wireName: r'status')
  String? get status;

  /// Max members
  @BuiltValueField(wireName: r'max_members')
  num? get maxMembers;

  UpdateActivityDto._();

  factory UpdateActivityDto([void updates(UpdateActivityDtoBuilder b)]) =
      _$UpdateActivityDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateActivityDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateActivityDto> get serializer =>
      _$UpdateActivityDtoSerializer();
}

class _$UpdateActivityDtoSerializer
    implements PrimitiveSerializer<UpdateActivityDto> {
  @override
  final Iterable<Type> types = const [UpdateActivityDto, _$UpdateActivityDto];

  @override
  final String wireName = r'UpdateActivityDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateActivityDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.activityName != null) {
      yield r'activity_name';
      yield serializers.serialize(
        object.activityName,
        specifiedType: const FullType(String),
      );
    }
    if (object.activityType != null) {
      yield r'activity_type';
      yield serializers.serialize(
        object.activityType,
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
    if (object.coordinatorId != null) {
      yield r'coordinator_id';
      yield serializers.serialize(
        object.coordinatorId,
        specifiedType: const FullType(String),
      );
    }
    if (object.meetingSchedule != null) {
      yield r'meeting_schedule';
      yield serializers.serialize(
        object.meetingSchedule,
        specifiedType: const FullType(String),
      );
    }
    if (object.location != null) {
      yield r'location';
      yield serializers.serialize(
        object.location,
        specifiedType: const FullType(String),
      );
    }
    if (object.status != null) {
      yield r'status';
      yield serializers.serialize(
        object.status,
        specifiedType: const FullType(String),
      );
    }
    if (object.maxMembers != null) {
      yield r'max_members';
      yield serializers.serialize(
        object.maxMembers,
        specifiedType: const FullType(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateActivityDto object, {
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
    required UpdateActivityDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'activity_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.activityName = valueDes;
          break;
        case r'activity_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.activityType = valueDes;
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
        case r'coordinator_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.coordinatorId = valueDes;
          break;
        case r'meeting_schedule':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.meetingSchedule = valueDes;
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
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.status = valueDes;
          break;
        case r'max_members':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.maxMembers = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateActivityDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateActivityDtoBuilder();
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
