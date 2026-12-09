//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_registration_accommodation_claim_dto.g.dart';

/// TertiaryRegistrationAccommodationClaimDto
///
/// Properties:
/// * [offeringId] - Requested offering the claim applies to
/// * [accommodationId] - Approved registration accommodation record
@BuiltValue()
abstract class TertiaryRegistrationAccommodationClaimDto
    implements
        Built<
          TertiaryRegistrationAccommodationClaimDto,
          TertiaryRegistrationAccommodationClaimDtoBuilder
        > {
  /// Requested offering the claim applies to
  @BuiltValueField(wireName: r'offering_id')
  String get offeringId;

  /// Approved registration accommodation record
  @BuiltValueField(wireName: r'accommodation_id')
  String get accommodationId;

  TertiaryRegistrationAccommodationClaimDto._();

  factory TertiaryRegistrationAccommodationClaimDto([
    void updates(TertiaryRegistrationAccommodationClaimDtoBuilder b),
  ]) = _$TertiaryRegistrationAccommodationClaimDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryRegistrationAccommodationClaimDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryRegistrationAccommodationClaimDto> get serializer =>
      _$TertiaryRegistrationAccommodationClaimDtoSerializer();
}

class _$TertiaryRegistrationAccommodationClaimDtoSerializer
    implements PrimitiveSerializer<TertiaryRegistrationAccommodationClaimDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryRegistrationAccommodationClaimDto,
    _$TertiaryRegistrationAccommodationClaimDto,
  ];

  @override
  final String wireName = r'TertiaryRegistrationAccommodationClaimDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryRegistrationAccommodationClaimDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'offering_id';
    yield serializers.serialize(
      object.offeringId,
      specifiedType: const FullType(String),
    );
    yield r'accommodation_id';
    yield serializers.serialize(
      object.accommodationId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryRegistrationAccommodationClaimDto object, {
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
    required TertiaryRegistrationAccommodationClaimDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'offering_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.offeringId = valueDes;
          break;
        case r'accommodation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.accommodationId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryRegistrationAccommodationClaimDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryRegistrationAccommodationClaimDtoBuilder();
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
