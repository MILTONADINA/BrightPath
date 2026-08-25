//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_event_dto.g.dart';

/// UpdateEventDto
///
/// Properties:
/// * [eventName] - Event name
/// * [description] - Event description
/// * [eventDate] - Event date
/// * [location] - Event location
/// * [maxAttendees] - Maximum attendees
@BuiltValue()
abstract class UpdateEventDto
    implements Built<UpdateEventDto, UpdateEventDtoBuilder> {
  /// Event name
  @BuiltValueField(wireName: r'event_name')
  String? get eventName;

  /// Event description
  @BuiltValueField(wireName: r'description')
  String? get description;

  /// Event date
  @BuiltValueField(wireName: r'event_date')
  String? get eventDate;

  /// Event location
  @BuiltValueField(wireName: r'location')
  String? get location;

  /// Maximum attendees
  @BuiltValueField(wireName: r'max_attendees')
  num? get maxAttendees;

  UpdateEventDto._();

  factory UpdateEventDto([void updates(UpdateEventDtoBuilder b)]) =
      _$UpdateEventDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateEventDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateEventDto> get serializer =>
      _$UpdateEventDtoSerializer();
}

class _$UpdateEventDtoSerializer
    implements PrimitiveSerializer<UpdateEventDto> {
  @override
  final Iterable<Type> types = const [UpdateEventDto, _$UpdateEventDto];

  @override
  final String wireName = r'UpdateEventDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateEventDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.eventName != null) {
      yield r'event_name';
      yield serializers.serialize(
        object.eventName,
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
    if (object.eventDate != null) {
      yield r'event_date';
      yield serializers.serialize(
        object.eventDate,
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
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateEventDto object, {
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
    required UpdateEventDtoBuilder result,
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
        case r'description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.description = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateEventDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateEventDtoBuilder();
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
