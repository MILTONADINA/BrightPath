//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'session_attendee_dto.g.dart';

/// SessionAttendeeDto
///
/// Properties:
/// * [studentId] - Student ID
/// * [present] - Whether student was present
@BuiltValue()
abstract class SessionAttendeeDto
    implements Built<SessionAttendeeDto, SessionAttendeeDtoBuilder> {
  /// Student ID
  @BuiltValueField(wireName: r'studentId')
  String get studentId;

  /// Whether student was present
  @BuiltValueField(wireName: r'present')
  bool get present;

  SessionAttendeeDto._();

  factory SessionAttendeeDto([void updates(SessionAttendeeDtoBuilder b)]) =
      _$SessionAttendeeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SessionAttendeeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SessionAttendeeDto> get serializer =>
      _$SessionAttendeeDtoSerializer();
}

class _$SessionAttendeeDtoSerializer
    implements PrimitiveSerializer<SessionAttendeeDto> {
  @override
  final Iterable<Type> types = const [SessionAttendeeDto, _$SessionAttendeeDto];

  @override
  final String wireName = r'SessionAttendeeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SessionAttendeeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'studentId';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'present';
    yield serializers.serialize(
      object.present,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SessionAttendeeDto object, {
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
    required SessionAttendeeDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'studentId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'present':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.present = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SessionAttendeeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SessionAttendeeDtoBuilder();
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
