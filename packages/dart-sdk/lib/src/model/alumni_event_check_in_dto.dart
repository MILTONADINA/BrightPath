//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_event_check_in_dto.g.dart';

/// AlumniEventCheckInDto
///
/// Properties:
/// * [intentId] - Stable operation identity
/// * [eventVersion] - Exact published event version
/// * [reservationId]
/// * [guestId]
/// * [deviceRef] - Opaque device reference
@BuiltValue()
abstract class AlumniEventCheckInDto
    implements Built<AlumniEventCheckInDto, AlumniEventCheckInDtoBuilder> {
  /// Stable operation identity
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Exact published event version
  @BuiltValueField(wireName: r'event_version')
  num get eventVersion;

  @BuiltValueField(wireName: r'reservation_id')
  String get reservationId;

  @BuiltValueField(wireName: r'guest_id')
  String? get guestId;

  /// Opaque device reference
  @BuiltValueField(wireName: r'device_ref')
  String? get deviceRef;

  AlumniEventCheckInDto._();

  factory AlumniEventCheckInDto([
    void updates(AlumniEventCheckInDtoBuilder b),
  ]) = _$AlumniEventCheckInDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniEventCheckInDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniEventCheckInDto> get serializer =>
      _$AlumniEventCheckInDtoSerializer();
}

class _$AlumniEventCheckInDtoSerializer
    implements PrimitiveSerializer<AlumniEventCheckInDto> {
  @override
  final Iterable<Type> types = const [
    AlumniEventCheckInDto,
    _$AlumniEventCheckInDto,
  ];

  @override
  final String wireName = r'AlumniEventCheckInDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniEventCheckInDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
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
    if (object.guestId != null) {
      yield r'guest_id';
      yield serializers.serialize(
        object.guestId,
        specifiedType: const FullType(String),
      );
    }
    if (object.deviceRef != null) {
      yield r'device_ref';
      yield serializers.serialize(
        object.deviceRef,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniEventCheckInDto object, {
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
    required AlumniEventCheckInDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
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
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.guestId = valueDes;
          break;
        case r'device_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.deviceRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniEventCheckInDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniEventCheckInDtoBuilder();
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
