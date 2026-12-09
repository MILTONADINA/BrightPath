//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_event_model_accommodation_response_dto.g.dart';

/// AlumniEventModelAccommodationResponseDto
///
/// Properties:
/// * [id]
/// * [reservationId]
/// * [operationalAdjustment]
@BuiltValue()
abstract class AlumniEventModelAccommodationResponseDto
    implements
        Built<
          AlumniEventModelAccommodationResponseDto,
          AlumniEventModelAccommodationResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'reservation_id')
  String get reservationId;

  @BuiltValueField(wireName: r'operational_adjustment')
  String get operationalAdjustment;

  AlumniEventModelAccommodationResponseDto._();

  factory AlumniEventModelAccommodationResponseDto([
    void updates(AlumniEventModelAccommodationResponseDtoBuilder b),
  ]) = _$AlumniEventModelAccommodationResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniEventModelAccommodationResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniEventModelAccommodationResponseDto> get serializer =>
      _$AlumniEventModelAccommodationResponseDtoSerializer();
}

class _$AlumniEventModelAccommodationResponseDtoSerializer
    implements PrimitiveSerializer<AlumniEventModelAccommodationResponseDto> {
  @override
  final Iterable<Type> types = const [
    AlumniEventModelAccommodationResponseDto,
    _$AlumniEventModelAccommodationResponseDto,
  ];

  @override
  final String wireName = r'AlumniEventModelAccommodationResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniEventModelAccommodationResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'reservation_id';
    yield serializers.serialize(
      object.reservationId,
      specifiedType: const FullType(String),
    );
    yield r'operational_adjustment';
    yield serializers.serialize(
      object.operationalAdjustment,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniEventModelAccommodationResponseDto object, {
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
    required AlumniEventModelAccommodationResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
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
        case r'operational_adjustment':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.operationalAdjustment = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniEventModelAccommodationResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniEventModelAccommodationResponseDtoBuilder();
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
