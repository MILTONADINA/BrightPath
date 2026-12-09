//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tenancy_lifecycle_present_offer_dto.g.dart';

/// TenancyLifecyclePresentOfferDto
///
/// Properties:
/// * [offerId]
/// * [offerVersion]
/// * [termsDigest] - sha256 terms digest returned with the offer
/// * [intentId]
@BuiltValue()
abstract class TenancyLifecyclePresentOfferDto
    implements
        Built<
          TenancyLifecyclePresentOfferDto,
          TenancyLifecyclePresentOfferDtoBuilder
        > {
  @BuiltValueField(wireName: r'offer_id')
  String get offerId;

  @BuiltValueField(wireName: r'offer_version')
  num get offerVersion;

  /// sha256 terms digest returned with the offer
  @BuiltValueField(wireName: r'terms_digest')
  String get termsDigest;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  TenancyLifecyclePresentOfferDto._();

  factory TenancyLifecyclePresentOfferDto([
    void updates(TenancyLifecyclePresentOfferDtoBuilder b),
  ]) = _$TenancyLifecyclePresentOfferDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TenancyLifecyclePresentOfferDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TenancyLifecyclePresentOfferDto> get serializer =>
      _$TenancyLifecyclePresentOfferDtoSerializer();
}

class _$TenancyLifecyclePresentOfferDtoSerializer
    implements PrimitiveSerializer<TenancyLifecyclePresentOfferDto> {
  @override
  final Iterable<Type> types = const [
    TenancyLifecyclePresentOfferDto,
    _$TenancyLifecyclePresentOfferDto,
  ];

  @override
  final String wireName = r'TenancyLifecyclePresentOfferDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TenancyLifecyclePresentOfferDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'offer_id';
    yield serializers.serialize(
      object.offerId,
      specifiedType: const FullType(String),
    );
    yield r'offer_version';
    yield serializers.serialize(
      object.offerVersion,
      specifiedType: const FullType(num),
    );
    yield r'terms_digest';
    yield serializers.serialize(
      object.termsDigest,
      specifiedType: const FullType(String),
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
    TenancyLifecyclePresentOfferDto object, {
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
    required TenancyLifecyclePresentOfferDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'offer_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.offerId = valueDes;
          break;
        case r'offer_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.offerVersion = valueDes;
          break;
        case r'terms_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.termsDigest = valueDes;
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
  TenancyLifecyclePresentOfferDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TenancyLifecyclePresentOfferDtoBuilder();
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
