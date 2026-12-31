//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_own_registration_dto.g.dart';

/// AlumniOwnRegistrationDto
///
/// Properties:
/// * [participantId]
/// * [eventId]
/// * [eventName]
/// * [eventDate] - ISO calendar date
@BuiltValue()
abstract class AlumniOwnRegistrationDto
    implements
        Built<AlumniOwnRegistrationDto, AlumniOwnRegistrationDtoBuilder> {
  @BuiltValueField(wireName: r'participant_id')
  String get participantId;

  @BuiltValueField(wireName: r'event_id')
  String get eventId;

  @BuiltValueField(wireName: r'event_name')
  String get eventName;

  /// ISO calendar date
  @BuiltValueField(wireName: r'event_date')
  String get eventDate;

  AlumniOwnRegistrationDto._();

  factory AlumniOwnRegistrationDto(
          [void updates(AlumniOwnRegistrationDtoBuilder b)]) =
      _$AlumniOwnRegistrationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniOwnRegistrationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniOwnRegistrationDto> get serializer =>
      _$AlumniOwnRegistrationDtoSerializer();
}

class _$AlumniOwnRegistrationDtoSerializer
    implements PrimitiveSerializer<AlumniOwnRegistrationDto> {
  @override
  final Iterable<Type> types = const [
    AlumniOwnRegistrationDto,
    _$AlumniOwnRegistrationDto
  ];

  @override
  final String wireName = r'AlumniOwnRegistrationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniOwnRegistrationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'participant_id';
    yield serializers.serialize(
      object.participantId,
      specifiedType: const FullType(String),
    );
    yield r'event_id';
    yield serializers.serialize(
      object.eventId,
      specifiedType: const FullType(String),
    );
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
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniOwnRegistrationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required AlumniOwnRegistrationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'participant_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.participantId = valueDes;
          break;
        case r'event_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.eventId = valueDes;
          break;
        case r'event_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.eventName = valueDes;
          break;
        case r'event_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.eventDate = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniOwnRegistrationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniOwnRegistrationDtoBuilder();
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
