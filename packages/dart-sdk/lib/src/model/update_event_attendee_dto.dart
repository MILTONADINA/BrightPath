//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_event_attendee_dto.g.dart';

/// UpdateEventAttendeeDto
///
/// Properties:
/// * [attended] - Mark attendee as attended
/// * [responseStatus] - Updated RSVP response status
@BuiltValue()
abstract class UpdateEventAttendeeDto
    implements Built<UpdateEventAttendeeDto, UpdateEventAttendeeDtoBuilder> {
  /// Mark attendee as attended
  @BuiltValueField(wireName: r'attended')
  bool? get attended;

  /// Updated RSVP response status
  @BuiltValueField(wireName: r'response_status')
  String? get responseStatus;

  UpdateEventAttendeeDto._();

  factory UpdateEventAttendeeDto([
    void updates(UpdateEventAttendeeDtoBuilder b),
  ]) = _$UpdateEventAttendeeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateEventAttendeeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateEventAttendeeDto> get serializer =>
      _$UpdateEventAttendeeDtoSerializer();
}

class _$UpdateEventAttendeeDtoSerializer
    implements PrimitiveSerializer<UpdateEventAttendeeDto> {
  @override
  final Iterable<Type> types = const [
    UpdateEventAttendeeDto,
    _$UpdateEventAttendeeDto,
  ];

  @override
  final String wireName = r'UpdateEventAttendeeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateEventAttendeeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.attended != null) {
      yield r'attended';
      yield serializers.serialize(
        object.attended,
        specifiedType: const FullType(bool),
      );
    }
    if (object.responseStatus != null) {
      yield r'response_status';
      yield serializers.serialize(
        object.responseStatus,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateEventAttendeeDto object, {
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
    required UpdateEventAttendeeDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'attended':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.attended = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateEventAttendeeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateEventAttendeeDtoBuilder();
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
