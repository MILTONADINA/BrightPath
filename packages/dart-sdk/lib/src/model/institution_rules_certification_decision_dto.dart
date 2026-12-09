//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_rules_certification_decision_dto.g.dart';

/// InstitutionRulesCertificationDecisionDto
///
/// Properties:
/// * [organizationId] - Leaf school (ADR-006).
/// * [intentId] - Client intent id (idempotency).
/// * [certificationRuleVersionId] - The exact certification rule version of the assessed unit's programme.
@BuiltValue()
abstract class InstitutionRulesCertificationDecisionDto
    implements
        Built<
          InstitutionRulesCertificationDecisionDto,
          InstitutionRulesCertificationDecisionDtoBuilder
        > {
  /// Leaf school (ADR-006).
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Client intent id (idempotency).
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The exact certification rule version of the assessed unit's programme.
  @BuiltValueField(wireName: r'certification_rule_version_id')
  String get certificationRuleVersionId;

  InstitutionRulesCertificationDecisionDto._();

  factory InstitutionRulesCertificationDecisionDto([
    void updates(InstitutionRulesCertificationDecisionDtoBuilder b),
  ]) = _$InstitutionRulesCertificationDecisionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionRulesCertificationDecisionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionRulesCertificationDecisionDto> get serializer =>
      _$InstitutionRulesCertificationDecisionDtoSerializer();
}

class _$InstitutionRulesCertificationDecisionDtoSerializer
    implements PrimitiveSerializer<InstitutionRulesCertificationDecisionDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionRulesCertificationDecisionDto,
    _$InstitutionRulesCertificationDecisionDto,
  ];

  @override
  final String wireName = r'InstitutionRulesCertificationDecisionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionRulesCertificationDecisionDto object, {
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
    yield r'certification_rule_version_id';
    yield serializers.serialize(
      object.certificationRuleVersionId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionRulesCertificationDecisionDto object, {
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
    required InstitutionRulesCertificationDecisionDtoBuilder result,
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
        case r'certification_rule_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.certificationRuleVersionId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionRulesCertificationDecisionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionRulesCertificationDecisionDtoBuilder();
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
