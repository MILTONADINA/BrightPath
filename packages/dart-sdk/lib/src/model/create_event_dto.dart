//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_event_dto.g.dart';

/// CreateEventDto
///
/// Properties:
/// * [eventName] - Event name
/// * [eventDate] - Event date
/// * [description] - Event description
/// * [location] - Event location
/// * [maxAttendees] - Maximum attendees
/// * [organizerId] - Organizer user ID
@BuiltValue()
abstract class CreateEventDto
    implements Built<CreateEventDto, CreateEventDtoBuilder> {
  /// Event name
  @BuiltValueField(wireName: r'event_name')
  String get eventName;

  /// Event date
  @BuiltValueField(wireName: r'event_date')
  String get eventDate;

  /// Event description
  @BuiltValueField(wireName: r'description')
  String? get description;

  /// Event location
  @BuiltValueField(wireName: r'location')
  String? get location;

  /// Maximum attendees
  @BuiltValueField(wireName: r'max_attendees')
  num? get maxAttendees;

  /// Organizer user ID
  @BuiltValueField(wireName: r'organizer_id')
  String? get organizerId;

  CreateEventDto._();

  factory CreateEventDto([void updates(CreateEventDtoBuilder b)]) =
      _$CreateEventDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateEventDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateEventDto> get serializer =>
      _$CreateEventDtoSerializer();
}

class _$CreateEventDtoSerializer
    implements PrimitiveSerializer<CreateEventDto> {
  @override
  final Iterable<Type> types = const [CreateEventDto, _$CreateEventDto];

  @override
  final String wireName = r'CreateEventDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateEventDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'event_name';
    yield serializers.serialize(
      object.eventName,
      specifiedType: const FullType(String),
    );
    yield r'event_date';
    yield serializers.serialize(
      object.eventDate,
      specifiedType: const FullType(String),
    );
    if (object.description != null) {
      yield r'description';
      yield serializers.serialize(
        object.description,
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
    if (object.maxAttendees != null) {
      yield r'max_attendees';
      yield serializers.serialize(
        object.maxAttendees,
        specifiedType: const FullType(num),
      );
    }
    if (object.organizerId != null) {
      yield r'organizer_id';
      yield serializers.serialize(
        object.organizerId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateEventDto object, {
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
    required CreateEventDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'event_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.eventName = valueDes;
          break;
        case r'event_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.eventDate = valueDes;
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
        case r'location':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.location = valueDes;
          break;
        case r'max_attendees':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.maxAttendees = valueDes;
          break;
        case r'organizer_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizerId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateEventDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateEventDtoBuilder();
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
