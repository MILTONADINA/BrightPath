//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/recruitment_offer_view_dto.dart';
import 'package:brightpath_api/src/model/recruitment_offer_delivery_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'recruitment_offer_delivery_result_dto.g.dart';

/// RecruitmentOfferDeliveryResultDto
///
/// Properties:
/// * [offer]
/// * [delivery]
@BuiltValue()
abstract class RecruitmentOfferDeliveryResultDto
    implements
        Built<
          RecruitmentOfferDeliveryResultDto,
          RecruitmentOfferDeliveryResultDtoBuilder
        > {
  @BuiltValueField(wireName: r'offer')
  RecruitmentOfferViewDto get offer;

  @BuiltValueField(wireName: r'delivery')
  RecruitmentOfferDeliveryViewDto get delivery;

  RecruitmentOfferDeliveryResultDto._();

  factory RecruitmentOfferDeliveryResultDto([
    void updates(RecruitmentOfferDeliveryResultDtoBuilder b),
  ]) = _$RecruitmentOfferDeliveryResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecruitmentOfferDeliveryResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecruitmentOfferDeliveryResultDto> get serializer =>
      _$RecruitmentOfferDeliveryResultDtoSerializer();
}

class _$RecruitmentOfferDeliveryResultDtoSerializer
    implements PrimitiveSerializer<RecruitmentOfferDeliveryResultDto> {
  @override
  final Iterable<Type> types = const [
    RecruitmentOfferDeliveryResultDto,
    _$RecruitmentOfferDeliveryResultDto,
  ];

  @override
  final String wireName = r'RecruitmentOfferDeliveryResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecruitmentOfferDeliveryResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'offer';
    yield serializers.serialize(
      object.offer,
      specifiedType: const FullType(RecruitmentOfferViewDto),
    );
    yield r'delivery';
    yield serializers.serialize(
      object.delivery,
      specifiedType: const FullType(RecruitmentOfferDeliveryViewDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecruitmentOfferDeliveryResultDto object, {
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
    required RecruitmentOfferDeliveryResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'offer':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(RecruitmentOfferViewDto),
                  )
                  as RecruitmentOfferViewDto;
          result.offer.replace(valueDes);
          break;
        case r'delivery':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecruitmentOfferDeliveryViewDto,
                    ),
                  )
                  as RecruitmentOfferDeliveryViewDto;
          result.delivery.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecruitmentOfferDeliveryResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecruitmentOfferDeliveryResultDtoBuilder();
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
