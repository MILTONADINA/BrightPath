//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_adjustments_aid_sponsor_link_dto.g.dart';

/// FinanceAdjustmentsAidSponsorLinkDto
///
/// Properties:
/// * [intentId]
/// * [sponsorRelationshipId] - A live sponsor relationship of the award learner, in the award tenant and school
@BuiltValue()
abstract class FinanceAdjustmentsAidSponsorLinkDto
    implements
        Built<
          FinanceAdjustmentsAidSponsorLinkDto,
          FinanceAdjustmentsAidSponsorLinkDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// A live sponsor relationship of the award learner, in the award tenant and school
  @BuiltValueField(wireName: r'sponsor_relationship_id')
  String get sponsorRelationshipId;

  FinanceAdjustmentsAidSponsorLinkDto._();

  factory FinanceAdjustmentsAidSponsorLinkDto([
    void updates(FinanceAdjustmentsAidSponsorLinkDtoBuilder b),
  ]) = _$FinanceAdjustmentsAidSponsorLinkDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceAdjustmentsAidSponsorLinkDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceAdjustmentsAidSponsorLinkDto> get serializer =>
      _$FinanceAdjustmentsAidSponsorLinkDtoSerializer();
}

class _$FinanceAdjustmentsAidSponsorLinkDtoSerializer
    implements PrimitiveSerializer<FinanceAdjustmentsAidSponsorLinkDto> {
  @override
  final Iterable<Type> types = const [
    FinanceAdjustmentsAidSponsorLinkDto,
    _$FinanceAdjustmentsAidSponsorLinkDto,
  ];

  @override
  final String wireName = r'FinanceAdjustmentsAidSponsorLinkDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceAdjustmentsAidSponsorLinkDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'sponsor_relationship_id';
    yield serializers.serialize(
      object.sponsorRelationshipId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceAdjustmentsAidSponsorLinkDto object, {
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
    required FinanceAdjustmentsAidSponsorLinkDtoBuilder result,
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
        case r'sponsor_relationship_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sponsorRelationshipId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceAdjustmentsAidSponsorLinkDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceAdjustmentsAidSponsorLinkDtoBuilder();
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
