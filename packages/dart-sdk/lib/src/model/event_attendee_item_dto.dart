//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'event_attendee_item_dto.g.dart';

/// EventAttendeeItemDto
///
/// Properties:
/// * [userId] - User id of the attendee
/// * [attendeeType] - Attendee type
/// * [responseStatus] - RSVP response status
/// * [attended] - Whether the attendee attended
@BuiltValue()
abstract class EventAttendeeItemDto
    implements Built<EventAttendeeItemDto, EventAttendeeItemDtoBuilder> {
  /// User id of the attendee
  @BuiltValueField(wireName: r'user_id')
  String? get userId;

  /// Attendee type
  @BuiltValueField(wireName: r'attendee_type')
  String get attendeeType;

  /// RSVP response status
  @BuiltValueField(wireName: r'response_status')
  String? get responseStatus;

  /// Whether the attendee attended
  @BuiltValueField(wireName: r'attended')
  bool? get attended;

  EventAttendeeItemDto._();

  factory EventAttendeeItemDto([void updates(EventAttendeeItemDtoBuilder b)]) =
      _$EventAttendeeItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EventAttendeeItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EventAttendeeItemDto> get serializer =>
      _$EventAttendeeItemDtoSerializer();
}

class _$EventAttendeeItemDtoSerializer
    implements PrimitiveSerializer<EventAttendeeItemDto> {
  @override
  final Iterable<Type> types = const [
    EventAttendeeItemDto,
    _$EventAttendeeItemDto,
  ];

  @override
  final String wireName = r'EventAttendeeItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EventAttendeeItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.userId != null) {
      yield r'user_id';
      yield serializers.serialize(
        object.userId,
        specifiedType: const FullType(String),
      );
    }
    yield r'attendee_type';
    yield serializers.serialize(
      object.attendeeType,
      specifiedType: const FullType(String),
    );
    if (object.responseStatus != null) {
      yield r'response_status';
      yield serializers.serialize(
        object.responseStatus,
        specifiedType: const FullType(String),
      );
    }
    if (object.attended != null) {
      yield r'attended';
      yield serializers.serialize(
        object.attended,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    EventAttendeeItemDto object, {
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
    required EventAttendeeItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'user_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.userId = valueDes;
          break;
        case r'attendee_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.attendeeType = valueDes;
          break;
        case r'response_status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.responseStatus = valueDes;
          break;
        case r'attended':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.attended = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EventAttendeeItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EventAttendeeItemDtoBuilder();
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
