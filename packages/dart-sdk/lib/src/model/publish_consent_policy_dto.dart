//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'publish_consent_policy_dto.g.dart';

/// PublishConsentPolicyDto
///
/// Properties:
/// * [organizationId] - School (organization) the policy governs
/// * [policyRef] - Reference to the approved consent/assent policy record
/// * [intentId] - Client intent id for idempotent publication
@BuiltValue()
abstract class PublishConsentPolicyDto
    implements Built<PublishConsentPolicyDto, PublishConsentPolicyDtoBuilder> {
  /// School (organization) the policy governs
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Reference to the approved consent/assent policy record
  @BuiltValueField(wireName: r'policy_ref')
  String get policyRef;

  /// Client intent id for idempotent publication
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  PublishConsentPolicyDto._();

  factory PublishConsentPolicyDto([
    void updates(PublishConsentPolicyDtoBuilder b),
  ]) = _$PublishConsentPolicyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PublishConsentPolicyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PublishConsentPolicyDto> get serializer =>
      _$PublishConsentPolicyDtoSerializer();
}

class _$PublishConsentPolicyDtoSerializer
    implements PrimitiveSerializer<PublishConsentPolicyDto> {
  @override
  final Iterable<Type> types = const [
    PublishConsentPolicyDto,
    _$PublishConsentPolicyDto,
  ];

  @override
  final String wireName = r'PublishConsentPolicyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PublishConsentPolicyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'policy_ref';
    yield serializers.serialize(
      object.policyRef,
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
    PublishConsentPolicyDto object, {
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
    required PublishConsentPolicyDtoBuilder result,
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
        case r'policy_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.policyRef = valueDes;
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
  PublishConsentPolicyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PublishConsentPolicyDtoBuilder();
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
