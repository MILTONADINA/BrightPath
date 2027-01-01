//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:brightpath_api/src/model/institution_rules_competency_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/institution_rules_result_term_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_rules_vocabulary_draft_dto.g.dart';

/// InstitutionRulesVocabularyDraftDto
///
/// Properties:
/// * [organizationId] - Leaf school (ADR-006).
/// * [intentId] - Client intent id (idempotency).
/// * [baseVersionNo] - The latest version number the caller saw (0 for the first version). A stale value answers 409.
/// * [sourceDocumentRef] - Reference to the reviewed source document this version transcribes.
/// * [accreditorName]
/// * [competencies]
/// * [resultTerms]
/// * [sourceDocumentDate] - Date of the source document.
@BuiltValue()
abstract class InstitutionRulesVocabularyDraftDto
    implements
        Built<InstitutionRulesVocabularyDraftDto,
            InstitutionRulesVocabularyDraftDtoBuilder> {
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

  @BuiltValueField(wireName: r'accreditor_name')
  String get accreditorName;

  @BuiltValueField(wireName: r'competencies')
  BuiltList<InstitutionRulesCompetencyDto> get competencies;

  @BuiltValueField(wireName: r'result_terms')
  BuiltList<InstitutionRulesResultTermDto> get resultTerms;

  /// Date of the source document.
  @BuiltValueField(wireName: r'source_document_date')
  Date get sourceDocumentDate;

  InstitutionRulesVocabularyDraftDto._();

  factory InstitutionRulesVocabularyDraftDto(
          [void updates(InstitutionRulesVocabularyDraftDtoBuilder b)]) =
      _$InstitutionRulesVocabularyDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionRulesVocabularyDraftDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionRulesVocabularyDraftDto> get serializer =>
      _$InstitutionRulesVocabularyDraftDtoSerializer();
}

class _$InstitutionRulesVocabularyDraftDtoSerializer
    implements PrimitiveSerializer<InstitutionRulesVocabularyDraftDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionRulesVocabularyDraftDto,
    _$InstitutionRulesVocabularyDraftDto
  ];

  @override
  final String wireName = r'InstitutionRulesVocabularyDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionRulesVocabularyDraftDto object, {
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
    yield r'accreditor_name';
    yield serializers.serialize(
      object.accreditorName,
      specifiedType: const FullType(String),
    );
    yield r'competencies';
    yield serializers.serialize(
      object.competencies,
      specifiedType:
          const FullType(BuiltList, [FullType(InstitutionRulesCompetencyDto)]),
    );
    yield r'result_terms';
    yield serializers.serialize(
      object.resultTerms,
      specifiedType:
          const FullType(BuiltList, [FullType(InstitutionRulesResultTermDto)]),
    );
    yield r'source_document_date';
    yield serializers.serialize(
      object.sourceDocumentDate,
      specifiedType: const FullType(Date),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionRulesVocabularyDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required InstitutionRulesVocabularyDraftDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'base_version_no':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.baseVersionNo = valueDes;
          break;
        case r'source_document_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.sourceDocumentRef = valueDes;
          break;
        case r'accreditor_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.accreditorName = valueDes;
          break;
        case r'competencies':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(InstitutionRulesCompetencyDto)]),
          ) as BuiltList<InstitutionRulesCompetencyDto>;
          result.competencies.replace(valueDes);
          break;
        case r'result_terms':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(InstitutionRulesResultTermDto)]),
          ) as BuiltList<InstitutionRulesResultTermDto>;
          result.resultTerms.replace(valueDes);
          break;
        case r'source_document_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(Date),
          ) as Date;
          result.sourceDocumentDate = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionRulesVocabularyDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionRulesVocabularyDraftDtoBuilder();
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
