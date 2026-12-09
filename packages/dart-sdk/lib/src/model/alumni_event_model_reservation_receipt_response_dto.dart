//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_event_model_reservation_receipt_response_dto.g.dart';

/// AlumniEventModelReservationReceiptResponseDto
///
/// Properties:
/// * [reservationId]
/// * [receiptId]
/// * [intentId]
/// * [state] - registered, waitlisted or expired
/// * [eventId]
/// * [eventVersion]
/// * [receivedAtUtc]
/// * [receivedLocal] - School-local wall clock
/// * [timezoneCalendarVersion]
/// * [source_]
/// * [guestIds]
@BuiltValue()
abstract class AlumniEventModelReservationReceiptResponseDto
    implements
        Built<
          AlumniEventModelReservationReceiptResponseDto,
          AlumniEventModelReservationReceiptResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'reservation_id')
  String get reservationId;

  @BuiltValueField(wireName: r'receipt_id')
  String get receiptId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// registered, waitlisted or expired
  @BuiltValueField(wireName: r'state')
  String get state;

  @BuiltValueField(wireName: r'event_id')
  String get eventId;

  @BuiltValueField(wireName: r'event_version')
  int get eventVersion;

  @BuiltValueField(wireName: r'received_at_utc')
  DateTime get receivedAtUtc;

  /// School-local wall clock
  @BuiltValueField(wireName: r'received_local')
  String get receivedLocal;

  @BuiltValueField(wireName: r'timezone_calendar_version')
  String get timezoneCalendarVersion;

  @BuiltValueField(wireName: r'source')
  String get source_;

  @BuiltValueField(wireName: r'guest_ids')
  BuiltList<String> get guestIds;

  AlumniEventModelReservationReceiptResponseDto._();

  factory AlumniEventModelReservationReceiptResponseDto([
    void updates(AlumniEventModelReservationReceiptResponseDtoBuilder b),
  ]) = _$AlumniEventModelReservationReceiptResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    AlumniEventModelReservationReceiptResponseDtoBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniEventModelReservationReceiptResponseDto>
  get serializer => _$AlumniEventModelReservationReceiptResponseDtoSerializer();
}

class _$AlumniEventModelReservationReceiptResponseDtoSerializer
    implements
        PrimitiveSerializer<AlumniEventModelReservationReceiptResponseDto> {
  @override
  final Iterable<Type> types = const [
    AlumniEventModelReservationReceiptResponseDto,
    _$AlumniEventModelReservationReceiptResponseDto,
  ];

  @override
  final String wireName = r'AlumniEventModelReservationReceiptResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniEventModelReservationReceiptResponseDto object, {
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
      specifiedType: const FullType(int),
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
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniEventModelReservationReceiptResponseDto object, {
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
    required AlumniEventModelReservationReceiptResponseDtoBuilder result,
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
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniEventModelReservationReceiptResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniEventModelReservationReceiptResponseDtoBuilder();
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
