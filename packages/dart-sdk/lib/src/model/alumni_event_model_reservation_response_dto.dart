//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/alumni_event_model_guest_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_event_model_reservation_response_dto.g.dart';

/// AlumniEventModelReservationResponseDto
///
/// Properties:
/// * [reservationId]
/// * [receiptId]
/// * [intentId]
/// * [state]
/// * [eventId]
/// * [eventVersion]
/// * [receivedAtUtc]
/// * [receivedLocal]
/// * [timezoneCalendarVersion]
/// * [source_]
/// * [guestIds]
/// * [alumniId]
/// * [guests]
@BuiltValue()
abstract class AlumniEventModelReservationResponseDto
    implements
        Built<
          AlumniEventModelReservationResponseDto,
          AlumniEventModelReservationResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'reservation_id')
  String get reservationId;

  @BuiltValueField(wireName: r'receipt_id')
  String get receiptId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'state')
  String get state;

  @BuiltValueField(wireName: r'event_id')
  String get eventId;

  @BuiltValueField(wireName: r'event_version')
  num get eventVersion;

  @BuiltValueField(wireName: r'received_at_utc')
  DateTime get receivedAtUtc;

  @BuiltValueField(wireName: r'received_local')
  String get receivedLocal;

  @BuiltValueField(wireName: r'timezone_calendar_version')
  String get timezoneCalendarVersion;

  @BuiltValueField(wireName: r'source')
  String get source_;

  @BuiltValueField(wireName: r'guest_ids')
  BuiltList<String> get guestIds;

  @BuiltValueField(wireName: r'alumni_id')
  String get alumniId;

  @BuiltValueField(wireName: r'guests')
  BuiltList<AlumniEventModelGuestResponseDto> get guests;

  AlumniEventModelReservationResponseDto._();

  factory AlumniEventModelReservationResponseDto([
    void updates(AlumniEventModelReservationResponseDtoBuilder b),
  ]) = _$AlumniEventModelReservationResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniEventModelReservationResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniEventModelReservationResponseDto> get serializer =>
      _$AlumniEventModelReservationResponseDtoSerializer();
}

class _$AlumniEventModelReservationResponseDtoSerializer
    implements PrimitiveSerializer<AlumniEventModelReservationResponseDto> {
  @override
  final Iterable<Type> types = const [
    AlumniEventModelReservationResponseDto,
    _$AlumniEventModelReservationResponseDto,
  ];

  @override
  final String wireName = r'AlumniEventModelReservationResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniEventModelReservationResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'reservation_id';
    yield serializers.serialize(
      object.reservationId,
      specifiedType: const FullType(String),
    );
    yield r'receipt_id';
    yield serializers.serialize(
      object.receiptId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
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
    yield r'received_at_utc';
    yield serializers.serialize(
      object.receivedAtUtc,
      specifiedType: const FullType(DateTime),
    );
    yield r'received_local';
    yield serializers.serialize(
      object.receivedLocal,
      specifiedType: const FullType(String),
    );
    yield r'timezone_calendar_version';
    yield serializers.serialize(
      object.timezoneCalendarVersion,
      specifiedType: const FullType(String),
    );
    yield r'source';
    yield serializers.serialize(
      object.source_,
      specifiedType: const FullType(String),
    );
    yield r'guest_ids';
    yield serializers.serialize(
      object.guestIds,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'alumni_id';
    yield serializers.serialize(
      object.alumniId,
      specifiedType: const FullType(String),
    );
    yield r'guests';
    yield serializers.serialize(
      object.guests,
      specifiedType: const FullType(BuiltList, [
        FullType(AlumniEventModelGuestResponseDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniEventModelReservationResponseDto object, {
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
    required AlumniEventModelReservationResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'reservation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reservationId = valueDes;
          break;
        case r'receipt_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.receiptId = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.state = valueDes;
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
        case r'received_at_utc':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.receivedAtUtc = valueDes;
          break;
        case r'received_local':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.receivedLocal = valueDes;
          break;
        case r'timezone_calendar_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.timezoneCalendarVersion = valueDes;
          break;
        case r'source':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.source_ = valueDes;
          break;
        case r'guest_ids':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.guestIds.replace(valueDes);
          break;
        case r'alumni_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.alumniId = valueDes;
          break;
        case r'guests':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AlumniEventModelGuestResponseDto),
                    ]),
                  )
                  as BuiltList<AlumniEventModelGuestResponseDto>;
          result.guests.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniEventModelReservationResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniEventModelReservationResponseDtoBuilder();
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
