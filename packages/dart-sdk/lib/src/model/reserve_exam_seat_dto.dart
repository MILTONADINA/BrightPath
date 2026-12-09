//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'reserve_exam_seat_dto.g.dart';

/// ReserveExamSeatDto
///
/// Properties:
/// * [registrationId] - Approved registration (candidate)
/// * [seatNumber] - Seat number within the venue capacity (1-based)
/// * [intentId] - Client idempotency key
@BuiltValue()
abstract class ReserveExamSeatDto
    implements Built<ReserveExamSeatDto, ReserveExamSeatDtoBuilder> {
  /// Approved registration (candidate)
  @BuiltValueField(wireName: r'registration_id')
  String get registrationId;

  /// Seat number within the venue capacity (1-based)
  @BuiltValueField(wireName: r'seat_number')
  num get seatNumber;

  /// Client idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  ReserveExamSeatDto._();

  factory ReserveExamSeatDto([void updates(ReserveExamSeatDtoBuilder b)]) =
      _$ReserveExamSeatDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ReserveExamSeatDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ReserveExamSeatDto> get serializer =>
      _$ReserveExamSeatDtoSerializer();
}

class _$ReserveExamSeatDtoSerializer
    implements PrimitiveSerializer<ReserveExamSeatDto> {
  @override
  final Iterable<Type> types = const [ReserveExamSeatDto, _$ReserveExamSeatDto];

  @override
  final String wireName = r'ReserveExamSeatDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ReserveExamSeatDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'registration_id';
    yield serializers.serialize(
      object.registrationId,
      specifiedType: const FullType(String),
    );
    yield r'seat_number';
    yield serializers.serialize(
      object.seatNumber,
      specifiedType: const FullType(num),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ReserveExamSeatDto object, {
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
    required ReserveExamSeatDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'registration_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.registrationId = valueDes;
          break;
        case r'seat_number':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.seatNumber = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ReserveExamSeatDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ReserveExamSeatDtoBuilder();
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
