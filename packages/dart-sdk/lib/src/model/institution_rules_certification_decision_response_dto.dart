//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_rules_certification_decision_response_dto.g.dart';

/// InstitutionRulesCertificationDecisionResponseDto
///
/// Properties:
/// * [assessmentId]
/// * [organizationId]
/// * [certificationRuleVersionId]
/// * [regulatorAuthorityVersionId]
/// * [accreditorVocabularyVersionId]
/// * [outcome]
/// * [resultTerm] - The rule version award / not-awarded term; null when evidence is missing.
/// * [missingEvidence] - Evidence components that were absent.
/// * [decidedAt]
/// * [replayed] - True when the same intent was replayed.
@BuiltValue()
abstract class InstitutionRulesCertificationDecisionResponseDto
    implements
        Built<
          InstitutionRulesCertificationDecisionResponseDto,
          InstitutionRulesCertificationDecisionResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'assessment_id')
  String get assessmentId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'certification_rule_version_id')
  String get certificationRuleVersionId;

  @BuiltValueField(wireName: r'regulator_authority_version_id')
  String get regulatorAuthorityVersionId;

  @BuiltValueField(wireName: r'accreditor_vocabulary_version_id')
  String get accreditorVocabularyVersionId;

  @BuiltValueField(wireName: r'outcome')
  InstitutionRulesCertificationDecisionResponseDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  awarded,  not_awarded,  evidence_missing,  };

  /// The rule version award / not-awarded term; null when evidence is missing.
  @BuiltValueField(wireName: r'result_term')
  String? get resultTerm;

  /// Evidence components that were absent.
  @BuiltValueField(wireName: r'missing_evidence')
  BuiltList<String> get missingEvidence;

  @BuiltValueField(wireName: r'decided_at')
  DateTime get decidedAt;

  /// True when the same intent was replayed.
  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  InstitutionRulesCertificationDecisionResponseDto._();

  factory InstitutionRulesCertificationDecisionResponseDto([
    void updates(InstitutionRulesCertificationDecisionResponseDtoBuilder b),
  ]) = _$InstitutionRulesCertificationDecisionResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    InstitutionRulesCertificationDecisionResponseDtoBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionRulesCertificationDecisionResponseDto>
  get serializer =>
      _$InstitutionRulesCertificationDecisionResponseDtoSerializer();
}

class _$InstitutionRulesCertificationDecisionResponseDtoSerializer
    implements
        PrimitiveSerializer<InstitutionRulesCertificationDecisionResponseDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionRulesCertificationDecisionResponseDto,
    _$InstitutionRulesCertificationDecisionResponseDto,
  ];

  @override
  final String wireName = r'InstitutionRulesCertificationDecisionResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionRulesCertificationDecisionResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'assessment_id';
    yield serializers.serialize(
      object.assessmentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'certification_rule_version_id';
    yield serializers.serialize(
      object.certificationRuleVersionId,
      specifiedType: const FullType(String),
    );
    yield r'regulator_authority_version_id';
    yield serializers.serialize(
      object.regulatorAuthorityVersionId,
      specifiedType: const FullType(String),
    );
    yield r'accreditor_vocabulary_version_id';
    yield serializers.serialize(
      object.accreditorVocabularyVersionId,
      specifiedType: const FullType(String),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(
        InstitutionRulesCertificationDecisionResponseDtoOutcomeEnum,
      ),
    );
    yield r'result_term';
    yield object.resultTerm == null
        ? null
        : serializers.serialize(
            object.resultTerm,
            specifiedType: const FullType.nullable(String),
          );
    yield r'missing_evidence';
    yield serializers.serialize(
      object.missingEvidence,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'decided_at';
    yield serializers.serialize(
      object.decidedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionRulesCertificationDecisionResponseDto object, {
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
    required InstitutionRulesCertificationDecisionResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'assessment_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assessmentId = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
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
        case r'regulator_authority_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.regulatorAuthorityVersionId = valueDes;
          break;
        case r'accreditor_vocabulary_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.accreditorVocabularyVersionId = valueDes;
          break;
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      InstitutionRulesCertificationDecisionResponseDtoOutcomeEnum,
                    ),
                  )
                  as InstitutionRulesCertificationDecisionResponseDtoOutcomeEnum;
          result.outcome = valueDes;
          break;
        case r'result_term':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.resultTerm = valueDes;
          break;
        case r'missing_evidence':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.missingEvidence.replace(valueDes);
          break;
        case r'decided_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.decidedAt = valueDes;
          break;
        case r'replayed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.replayed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionRulesCertificationDecisionResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionRulesCertificationDecisionResponseDtoBuilder();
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

class InstitutionRulesCertificationDecisionResponseDtoOutcomeEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'awarded')
  static const InstitutionRulesCertificationDecisionResponseDtoOutcomeEnum
  awarded =
      _$institutionRulesCertificationDecisionResponseDtoOutcomeEnum_awarded;
  @BuiltValueEnumConst(wireName: r'not_awarded')
  static const InstitutionRulesCertificationDecisionResponseDtoOutcomeEnum
  notAwarded =
      _$institutionRulesCertificationDecisionResponseDtoOutcomeEnum_notAwarded;
  @BuiltValueEnumConst(wireName: r'evidence_missing')
  static const InstitutionRulesCertificationDecisionResponseDtoOutcomeEnum
  evidenceMissing =
      _$institutionRulesCertificationDecisionResponseDtoOutcomeEnum_evidenceMissing;

  static Serializer<InstitutionRulesCertificationDecisionResponseDtoOutcomeEnum>
  get serializer =>
      _$institutionRulesCertificationDecisionResponseDtoOutcomeEnumSerializer;

  const InstitutionRulesCertificationDecisionResponseDtoOutcomeEnum._(
    String name,
  ) : super(name);

  static BuiltSet<InstitutionRulesCertificationDecisionResponseDtoOutcomeEnum>
  get values =>
      _$institutionRulesCertificationDecisionResponseDtoOutcomeEnumValues;
  static InstitutionRulesCertificationDecisionResponseDtoOutcomeEnum valueOf(
    String name,
  ) => _$institutionRulesCertificationDecisionResponseDtoOutcomeEnumValueOf(
    name,
  );
}
