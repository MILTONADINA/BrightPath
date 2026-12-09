//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/institution_rules_composition_rule_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_rules_certification_version_dto.g.dart';

/// InstitutionRulesCertificationVersionDto
///
/// Properties:
/// * [organizationId] - Leaf school (ADR-006).
/// * [intentId] - Client intent id (idempotency).
/// * [baseVersionNo] - The latest version number the caller saw (0 for the first version). A stale value answers 409.
/// * [sourceDocumentRef] - Reference to the reviewed source document this version transcribes.
/// * [regulatorAuthorityVersionId]
/// * [accreditorVocabularyVersionId]
/// * [compositionRule]
@BuiltValue()
abstract class InstitutionRulesCertificationVersionDto
    implements
        Built<
          InstitutionRulesCertificationVersionDto,
          InstitutionRulesCertificationVersionDtoBuilder
        > {
  /// Leaf school (ADR-006).
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Client intent id (idempotency).
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The latest version number the caller saw (0 for the first version). A stale value answers 409.
  @BuiltValueField(wireName: r'base_version_no')
  num get baseVersionNo;

  /// Reference to the reviewed source document this version transcribes.
  @BuiltValueField(wireName: r'source_document_ref')
  String get sourceDocumentRef;

  @BuiltValueField(wireName: r'regulator_authority_version_id')
  String? get regulatorAuthorityVersionId;

  @BuiltValueField(wireName: r'accreditor_vocabulary_version_id')
  String? get accreditorVocabularyVersionId;

  @BuiltValueField(wireName: r'composition_rule')
  InstitutionRulesCompositionRuleDto? get compositionRule;

  InstitutionRulesCertificationVersionDto._();

  factory InstitutionRulesCertificationVersionDto([
    void updates(InstitutionRulesCertificationVersionDtoBuilder b),
  ]) = _$InstitutionRulesCertificationVersionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionRulesCertificationVersionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionRulesCertificationVersionDto> get serializer =>
      _$InstitutionRulesCertificationVersionDtoSerializer();
}

class _$InstitutionRulesCertificationVersionDtoSerializer
    implements PrimitiveSerializer<InstitutionRulesCertificationVersionDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionRulesCertificationVersionDto,
    _$InstitutionRulesCertificationVersionDto,
  ];

  @override
  final String wireName = r'InstitutionRulesCertificationVersionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionRulesCertificationVersionDto object, {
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
    yield r'base_version_no';
    yield serializers.serialize(
      object.baseVersionNo,
      specifiedType: const FullType(num),
    );
    yield r'source_document_ref';
    yield serializers.serialize(
      object.sourceDocumentRef,
      specifiedType: const FullType(String),
    );
    if (object.regulatorAuthorityVersionId != null) {
      yield r'regulator_authority_version_id';
      yield serializers.serialize(
        object.regulatorAuthorityVersionId,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.accreditorVocabularyVersionId != null) {
      yield r'accreditor_vocabulary_version_id';
      yield serializers.serialize(
        object.accreditorVocabularyVersionId,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.compositionRule != null) {
      yield r'composition_rule';
      yield serializers.serialize(
        object.compositionRule,
        specifiedType: const FullType.nullable(
          InstitutionRulesCompositionRuleDto,
        ),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionRulesCertificationVersionDto object, {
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
    required InstitutionRulesCertificationVersionDtoBuilder result,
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
        case r'base_version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersionNo = valueDes;
          break;
        case r'source_document_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sourceDocumentRef = valueDes;
          break;
        case r'regulator_authority_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.regulatorAuthorityVersionId = valueDes;
          break;
        case r'accreditor_vocabulary_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.accreditorVocabularyVersionId = valueDes;
          break;
        case r'composition_rule':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      InstitutionRulesCompositionRuleDto,
                    ),
                  )
                  as InstitutionRulesCompositionRuleDto?;
          if (valueDes == null) continue;
          result.compositionRule.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionRulesCertificationVersionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionRulesCertificationVersionDtoBuilder();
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
