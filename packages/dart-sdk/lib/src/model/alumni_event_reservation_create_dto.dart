//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/alumni_event_guest_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_event_reservation_create_dto.g.dart';

/// AlumniEventReservationCreateDto
///
/// Properties:
/// * [intentId] - Stable operation identity
/// * [alumniId]
/// * [guests]
@BuiltValue()
abstract class AlumniEventReservationCreateDto
    implements
        Built<
          AlumniEventReservationCreateDto,
          AlumniEventReservationCreateDtoBuilder
        > {
  /// Stable operation identity
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'alumni_id')
  String get alumniId;

  @BuiltValueField(wireName: r'guests')
  BuiltList<AlumniEventGuestDto>? get guests;

  AlumniEventReservationCreateDto._();

  factory AlumniEventReservationCreateDto([
    void updates(AlumniEventReservationCreateDtoBuilder b),
  ]) = _$AlumniEventReservationCreateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniEventReservationCreateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniEventReservationCreateDto> get serializer =>
      _$AlumniEventReservationCreateDtoSerializer();
}

class _$AlumniEventReservationCreateDtoSerializer
    implements PrimitiveSerializer<AlumniEventReservationCreateDto> {
  @override
  final Iterable<Type> types = const [
    AlumniEventReservationCreateDto,
    _$AlumniEventReservationCreateDto,
  ];

  @override
  final String wireName = r'AlumniEventReservationCreateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniEventReservationCreateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'alumni_id';
    yield serializers.serialize(
      object.alumniId,
      specifiedType: const FullType(String),
    );
    if (object.guests != null) {
      yield r'guests';
      yield serializers.serialize(
        object.guests,
        specifiedType: const FullType(BuiltList, [
          FullType(AlumniEventGuestDto),
        ]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniEventReservationCreateDto object, {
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
    required AlumniEventReservationCreateDtoBuilder result,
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
                      FullType(AlumniEventGuestDto),
                    ]),
                  )
                  as BuiltList<AlumniEventGuestDto>;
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
  AlumniEventReservationCreateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniEventReservationCreateDtoBuilder();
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
