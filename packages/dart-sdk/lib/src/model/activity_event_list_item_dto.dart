//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'activity_event_list_item_dto.g.dart';

/// ActivityEventListItemDto
///
/// Properties:
/// * [id]
/// * [activityId]
/// * [status]
/// * [currentVersion]
/// * [startsAt]
/// * [endsAt]
/// * [location]
/// * [createdAt]
@BuiltValue()
abstract class ActivityEventListItemDto
    implements
        Built<ActivityEventListItemDto, ActivityEventListItemDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'activity_id')
  String get activityId;

  @BuiltValueField(wireName: r'status')
  ActivityEventListItemDtoStatusEnum get status;
  // enum statusEnum {  scheduled,  cancelled,  };

  @BuiltValueField(wireName: r'current_version')
  num get currentVersion;

  @BuiltValueField(wireName: r'starts_at')
  DateTime? get startsAt;

  @BuiltValueField(wireName: r'ends_at')
  DateTime? get endsAt;

  @BuiltValueField(wireName: r'location')
  String? get location;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  ActivityEventListItemDto._();

  factory ActivityEventListItemDto([
    void updates(ActivityEventListItemDtoBuilder b),
  ]) = _$ActivityEventListItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ActivityEventListItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ActivityEventListItemDto> get serializer =>
      _$ActivityEventListItemDtoSerializer();
}

class _$ActivityEventListItemDtoSerializer
    implements PrimitiveSerializer<ActivityEventListItemDto> {
  @override
  final Iterable<Type> types = const [
    ActivityEventListItemDto,
    _$ActivityEventListItemDto,
  ];

  @override
  final String wireName = r'ActivityEventListItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ActivityEventListItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'activity_id';
    yield serializers.serialize(
      object.activityId,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(ActivityEventListItemDtoStatusEnum),
    );
    yield r'current_version';
    yield serializers.serialize(
      object.currentVersion,
      specifiedType: const FullType(num),
    );
    yield r'starts_at';
    yield object.startsAt == null
        ? null
        : serializers.serialize(
            object.startsAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'ends_at';
    yield object.endsAt == null
        ? null
        : serializers.serialize(
            object.endsAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'location';
    yield object.location == null
        ? null
        : serializers.serialize(
            object.location,
            specifiedType: const FullType.nullable(String),
          );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ActivityEventListItemDto object, {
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
    required ActivityEventListItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'activity_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.activityId = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ActivityEventListItemDtoStatusEnum,
                    ),
                  )
                  as ActivityEventListItemDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'current_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.currentVersion = valueDes;
          break;
        case r'starts_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.startsAt = valueDes;
          break;
        case r'ends_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.endsAt = valueDes;
          break;
        case r'location':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.location = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ActivityEventListItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ActivityEventListItemDtoBuilder();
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

class ActivityEventListItemDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'scheduled')
  static const ActivityEventListItemDtoStatusEnum scheduled =
      _$activityEventListItemDtoStatusEnum_scheduled;
  @BuiltValueEnumConst(wireName: r'cancelled')
  static const ActivityEventListItemDtoStatusEnum cancelled =
      _$activityEventListItemDtoStatusEnum_cancelled;

  static Serializer<ActivityEventListItemDtoStatusEnum> get serializer =>
      _$activityEventListItemDtoStatusEnumSerializer;

  const ActivityEventListItemDtoStatusEnum._(String name) : super(name);

  static BuiltSet<ActivityEventListItemDtoStatusEnum> get values =>
      _$activityEventListItemDtoStatusEnumValues;
  static ActivityEventListItemDtoStatusEnum valueOf(String name) =>
      _$activityEventListItemDtoStatusEnumValueOf(name);
}
