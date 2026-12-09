//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'event_feed_item_dto.g.dart';

/// EventFeedItemDto
///
/// Properties:
/// * [id]
/// * [type]
/// * [entityType]
/// * [entityId]
/// * [payload] - Minimal non-authoritative refetch hint
/// * [occurredAt]
@BuiltValue()
abstract class EventFeedItemDto
    implements Built<EventFeedItemDto, EventFeedItemDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'type')
  EventFeedItemDtoTypeEnum get type;
  // enum typeEnum {  new_notification,  new_message,  attendance_update,  grade_posted,  read_receipt_updated,  };

  @BuiltValueField(wireName: r'entity_type')
  String get entityType;

  @BuiltValueField(wireName: r'entity_id')
  String get entityId;

  /// Minimal non-authoritative refetch hint
  @BuiltValueField(wireName: r'payload')
  BuiltMap<String, JsonObject?> get payload;

  @BuiltValueField(wireName: r'occurred_at')
  DateTime get occurredAt;

  EventFeedItemDto._();

  factory EventFeedItemDto([void updates(EventFeedItemDtoBuilder b)]) =
      _$EventFeedItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EventFeedItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EventFeedItemDto> get serializer =>
      _$EventFeedItemDtoSerializer();
}

class _$EventFeedItemDtoSerializer
    implements PrimitiveSerializer<EventFeedItemDto> {
  @override
  final Iterable<Type> types = const [EventFeedItemDto, _$EventFeedItemDto];

  @override
  final String wireName = r'EventFeedItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EventFeedItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'type';
    yield serializers.serialize(
      object.type,
      specifiedType: const FullType(EventFeedItemDtoTypeEnum),
    );
    yield r'entity_type';
    yield serializers.serialize(
      object.entityType,
      specifiedType: const FullType(String),
    );
    yield r'entity_id';
    yield serializers.serialize(
      object.entityId,
      specifiedType: const FullType(String),
    );
    yield r'payload';
    yield serializers.serialize(
      object.payload,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType.nullable(JsonObject),
      ]),
    );
    yield r'occurred_at';
    yield serializers.serialize(
      object.occurredAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EventFeedItemDto object, {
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
    required EventFeedItemDtoBuilder result,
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
        case r'type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(EventFeedItemDtoTypeEnum),
                  )
                  as EventFeedItemDtoTypeEnum;
          result.type = valueDes;
          break;
        case r'entity_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.entityType = valueDes;
          break;
        case r'entity_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.entityId = valueDes;
          break;
        case r'payload':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>;
          result.payload.replace(valueDes);
          break;
        case r'occurred_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.occurredAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EventFeedItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EventFeedItemDtoBuilder();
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

class EventFeedItemDtoTypeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'new_notification')
  static const EventFeedItemDtoTypeEnum newNotification =
      _$eventFeedItemDtoTypeEnum_newNotification;
  @BuiltValueEnumConst(wireName: r'new_message')
  static const EventFeedItemDtoTypeEnum newMessage =
      _$eventFeedItemDtoTypeEnum_newMessage;
  @BuiltValueEnumConst(wireName: r'attendance_update')
  static const EventFeedItemDtoTypeEnum attendanceUpdate =
      _$eventFeedItemDtoTypeEnum_attendanceUpdate;
  @BuiltValueEnumConst(wireName: r'grade_posted')
  static const EventFeedItemDtoTypeEnum gradePosted =
      _$eventFeedItemDtoTypeEnum_gradePosted;
  @BuiltValueEnumConst(wireName: r'read_receipt_updated')
  static const EventFeedItemDtoTypeEnum readReceiptUpdated =
      _$eventFeedItemDtoTypeEnum_readReceiptUpdated;

  static Serializer<EventFeedItemDtoTypeEnum> get serializer =>
      _$eventFeedItemDtoTypeEnumSerializer;

  const EventFeedItemDtoTypeEnum._(String name) : super(name);

  static BuiltSet<EventFeedItemDtoTypeEnum> get values =>
      _$eventFeedItemDtoTypeEnumValues;
  static EventFeedItemDtoTypeEnum valueOf(String name) =>
      _$eventFeedItemDtoTypeEnumValueOf(name);
}
