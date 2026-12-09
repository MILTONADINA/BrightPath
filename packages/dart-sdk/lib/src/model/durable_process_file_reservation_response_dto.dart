//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/durable_process_file_capability_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'durable_process_file_reservation_response_dto.g.dart';

/// DurableProcessFileReservationResponseDto
///
/// Properties:
/// * [reservationRef] - Opaque, non-authorizing reservation reference (may be persisted)
/// * [capability]
/// * [offset] - Server-acknowledged byte offset
/// * [expiresAt] - Reservation expiry
@BuiltValue()
abstract class DurableProcessFileReservationResponseDto
    implements
        Built<
          DurableProcessFileReservationResponseDto,
          DurableProcessFileReservationResponseDtoBuilder
        > {
  /// Opaque, non-authorizing reservation reference (may be persisted)
  @BuiltValueField(wireName: r'reservation_ref')
  String get reservationRef;

  @BuiltValueField(wireName: r'capability')
  DurableProcessFileCapabilityDto get capability;

  /// Server-acknowledged byte offset
  @BuiltValueField(wireName: r'offset')
  num get offset;

  /// Reservation expiry
  @BuiltValueField(wireName: r'expires_at')
  DateTime get expiresAt;

  DurableProcessFileReservationResponseDto._();

  factory DurableProcessFileReservationResponseDto([
    void updates(DurableProcessFileReservationResponseDtoBuilder b),
  ]) = _$DurableProcessFileReservationResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DurableProcessFileReservationResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DurableProcessFileReservationResponseDto> get serializer =>
      _$DurableProcessFileReservationResponseDtoSerializer();
}

class _$DurableProcessFileReservationResponseDtoSerializer
    implements PrimitiveSerializer<DurableProcessFileReservationResponseDto> {
  @override
  final Iterable<Type> types = const [
    DurableProcessFileReservationResponseDto,
    _$DurableProcessFileReservationResponseDto,
  ];

  @override
  final String wireName = r'DurableProcessFileReservationResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DurableProcessFileReservationResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'reservation_ref';
    yield serializers.serialize(
      object.reservationRef,
      specifiedType: const FullType(String),
    );
    yield r'capability';
    yield serializers.serialize(
      object.capability,
      specifiedType: const FullType(DurableProcessFileCapabilityDto),
    );
    yield r'offset';
    yield serializers.serialize(
      object.offset,
      specifiedType: const FullType(num),
    );
    yield r'expires_at';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DurableProcessFileReservationResponseDto object, {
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
    required DurableProcessFileReservationResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'reservation_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reservationRef = valueDes;
          break;
        case r'capability':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      DurableProcessFileCapabilityDto,
                    ),
                  )
                  as DurableProcessFileCapabilityDto;
          result.capability.replace(valueDes);
          break;
        case r'offset':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.offset = valueDes;
          break;
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.expiresAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DurableProcessFileReservationResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DurableProcessFileReservationResponseDtoBuilder();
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
