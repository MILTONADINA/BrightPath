//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'offer_released_seat_dto.g.dart';

/// OfferReleasedSeatDto
///
/// Properties:
/// * [organizationId]
/// * [offeringId]
/// * [releaseId] - Registration transition (drop, withdraw or swap) that released the seat
@BuiltValue()
abstract class OfferReleasedSeatDto
    implements Built<OfferReleasedSeatDto, OfferReleasedSeatDtoBuilder> {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'offering_id')
  String get offeringId;

  /// Registration transition (drop, withdraw or swap) that released the seat
  @BuiltValueField(wireName: r'release_id')
  String get releaseId;

  OfferReleasedSeatDto._();

  factory OfferReleasedSeatDto([void updates(OfferReleasedSeatDtoBuilder b)]) =
      _$OfferReleasedSeatDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(OfferReleasedSeatDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<OfferReleasedSeatDto> get serializer =>
      _$OfferReleasedSeatDtoSerializer();
}

class _$OfferReleasedSeatDtoSerializer
    implements PrimitiveSerializer<OfferReleasedSeatDto> {
  @override
  final Iterable<Type> types = const [
    OfferReleasedSeatDto,
    _$OfferReleasedSeatDto,
  ];

  @override
  final String wireName = r'OfferReleasedSeatDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    OfferReleasedSeatDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'offering_id';
    yield serializers.serialize(
      object.offeringId,
      specifiedType: const FullType(String),
    );
    yield r'release_id';
    yield serializers.serialize(
      object.releaseId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    OfferReleasedSeatDto object, {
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
    required OfferReleasedSeatDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'offering_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.offeringId = valueDes;
          break;
        case r'release_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.releaseId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  OfferReleasedSeatDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = OfferReleasedSeatDtoBuilder();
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
