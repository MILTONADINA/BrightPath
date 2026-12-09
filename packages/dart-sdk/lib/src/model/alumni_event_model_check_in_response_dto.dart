//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_event_model_check_in_response_dto.g.dart';

/// AlumniEventModelCheckInResponseDto
///
/// Properties:
/// * [checkInId]
/// * [eventId]
/// * [eventVersion]
/// * [reservationId]
/// * [guestId]
/// * [kind]
/// * [correctsId]
/// * [actorId]
/// * [deviceRef]
/// * [occurredAt]
/// * [occurredLocal]
@BuiltValue()
abstract class AlumniEventModelCheckInResponseDto
    implements
        Built<
          AlumniEventModelCheckInResponseDto,
          AlumniEventModelCheckInResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'check_in_id')
  String get checkInId;

  @BuiltValueField(wireName: r'event_id')
  String get eventId;

  @BuiltValueField(wireName: r'event_version')
  num get eventVersion;

  @BuiltValueField(wireName: r'reservation_id')
  String get reservationId;

  @BuiltValueField(wireName: r'guest_id')
  String? get guestId;

  @BuiltValueField(wireName: r'kind')
  String get kind;

  @BuiltValueField(wireName: r'corrects_id')
  String? get correctsId;

  @BuiltValueField(wireName: r'actor_id')
  String? get actorId;

  @BuiltValueField(wireName: r'device_ref')
  String? get deviceRef;

  @BuiltValueField(wireName: r'occurred_at')
  DateTime get occurredAt;

  @BuiltValueField(wireName: r'occurred_local')
  String get occurredLocal;

  AlumniEventModelCheckInResponseDto._();

  factory AlumniEventModelCheckInResponseDto([
    void updates(AlumniEventModelCheckInResponseDtoBuilder b),
  ]) = _$AlumniEventModelCheckInResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniEventModelCheckInResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniEventModelCheckInResponseDto> get serializer =>
      _$AlumniEventModelCheckInResponseDtoSerializer();
}

class _$AlumniEventModelCheckInResponseDtoSerializer
    implements PrimitiveSerializer<AlumniEventModelCheckInResponseDto> {
  @override
  final Iterable<Type> types = const [
    AlumniEventModelCheckInResponseDto,
    _$AlumniEventModelCheckInResponseDto,
  ];

  @override
  final String wireName = r'AlumniEventModelCheckInResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniEventModelCheckInResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'check_in_id';
    yield serializers.serialize(
      object.checkInId,
      specifiedType: const FullType(String),
    );
    yield r'event_id';
    yield serializers.serialize(
      object.eventId,
      specifiedType: const FullType(String),
    );
    yield r'event_version';
    yield serializers.serialize(
      object.eventVersion,
      specifiedType: const FullType(num),
    );
    yield r'reservation_id';
    yield serializers.serialize(
      object.reservationId,
      specifiedType: const FullType(String),
    );
    yield r'guest_id';
    yield object.guestId == null
        ? null
        : serializers.serialize(
            object.guestId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(String),
    );
    yield r'corrects_id';
    yield object.correctsId == null
        ? null
        : serializers.serialize(
            object.correctsId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'actor_id';
    yield object.actorId == null
        ? null
        : serializers.serialize(
            object.actorId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'device_ref';
    yield object.deviceRef == null
        ? null
        : serializers.serialize(
            object.deviceRef,
            specifiedType: const FullType.nullable(String),
          );
    yield r'occurred_at';
    yield serializers.serialize(
      object.occurredAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'occurred_local';
    yield serializers.serialize(
      object.occurredLocal,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniEventModelCheckInResponseDto object, {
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
    required AlumniEventModelCheckInResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'check_in_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.checkInId = valueDes;
          break;
        case r'event_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.eventId = valueDes;
          break;
        case r'event_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.eventVersion = valueDes;
          break;
        case r'reservation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reservationId = valueDes;
          break;
        case r'guest_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.guestId = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.kind = valueDes;
          break;
        case r'corrects_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.correctsId = valueDes;
          break;
        case r'actor_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.actorId = valueDes;
          break;
        case r'device_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.deviceRef = valueDes;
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
        case r'occurred_local':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.occurredLocal = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniEventModelCheckInResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniEventModelCheckInResponseDtoBuilder();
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
