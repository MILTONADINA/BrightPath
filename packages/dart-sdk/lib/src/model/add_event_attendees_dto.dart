//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/event_attendee_item_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'add_event_attendees_dto.g.dart';

/// AddEventAttendeesDto
///
/// Properties:
/// * [attendees] - Attendees to add to the event (1..100)
@BuiltValue()
abstract class AddEventAttendeesDto
    implements Built<AddEventAttendeesDto, AddEventAttendeesDtoBuilder> {
  /// Attendees to add to the event (1..100)
  @BuiltValueField(wireName: r'attendees')
  BuiltList<EventAttendeeItemDto> get attendees;

  AddEventAttendeesDto._();

  factory AddEventAttendeesDto([void updates(AddEventAttendeesDtoBuilder b)]) =
      _$AddEventAttendeesDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AddEventAttendeesDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AddEventAttendeesDto> get serializer =>
      _$AddEventAttendeesDtoSerializer();
}

class _$AddEventAttendeesDtoSerializer
    implements PrimitiveSerializer<AddEventAttendeesDto> {
  @override
  final Iterable<Type> types = const [
    AddEventAttendeesDto,
    _$AddEventAttendeesDto,
  ];

  @override
  final String wireName = r'AddEventAttendeesDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AddEventAttendeesDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'attendees';
    yield serializers.serialize(
      object.attendees,
      specifiedType: const FullType(BuiltList, [
        FullType(EventAttendeeItemDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AddEventAttendeesDto object, {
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
    required AddEventAttendeesDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'attendees':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(EventAttendeeItemDto),
                    ]),
                  )
                  as BuiltList<EventAttendeeItemDto>;
          result.attendees.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AddEventAttendeesDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AddEventAttendeesDtoBuilder();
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
