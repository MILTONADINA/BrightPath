//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'configure_placement_policy_dto.g.dart';

/// ConfigurePlacementPolicyDto
///
/// Properties:
/// * [organizationId] - School (organization) the policy applies to
/// * [intentId] - Client-generated idempotency key
/// * [inclusivePlacementReview] - Placements require an inclusive-placement review note
/// * [safeguardingReviewRequired] - Placements require a safeguarding review note
@BuiltValue()
abstract class ConfigurePlacementPolicyDto
    implements
        Built<ConfigurePlacementPolicyDto, ConfigurePlacementPolicyDtoBuilder> {
  /// School (organization) the policy applies to
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Client-generated idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Placements require an inclusive-placement review note
  @BuiltValueField(wireName: r'inclusive_placement_review')
  bool get inclusivePlacementReview;

  /// Placements require a safeguarding review note
  @BuiltValueField(wireName: r'safeguarding_review_required')
  bool get safeguardingReviewRequired;

  ConfigurePlacementPolicyDto._();

  factory ConfigurePlacementPolicyDto([
    void updates(ConfigurePlacementPolicyDtoBuilder b),
  ]) = _$ConfigurePlacementPolicyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ConfigurePlacementPolicyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConfigurePlacementPolicyDto> get serializer =>
      _$ConfigurePlacementPolicyDtoSerializer();
}

class _$ConfigurePlacementPolicyDtoSerializer
    implements PrimitiveSerializer<ConfigurePlacementPolicyDto> {
  @override
  final Iterable<Type> types = const [
    ConfigurePlacementPolicyDto,
    _$ConfigurePlacementPolicyDto,
  ];

  @override
  final String wireName = r'ConfigurePlacementPolicyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConfigurePlacementPolicyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'inclusive_placement_review';
    yield serializers.serialize(
      object.inclusivePlacementReview,
      specifiedType: const FullType(bool),
    );
    yield r'safeguarding_review_required';
    yield serializers.serialize(
      object.safeguardingReviewRequired,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ConfigurePlacementPolicyDto object, {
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
    required ConfigurePlacementPolicyDtoBuilder result,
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
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'inclusive_placement_review':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.inclusivePlacementReview = valueDes;
          break;
        case r'safeguarding_review_required':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.safeguardingReviewRequired = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ConfigurePlacementPolicyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ConfigurePlacementPolicyDtoBuilder();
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
