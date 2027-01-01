//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:brightpath_api/src/model/institution_rules_composition_rule_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_rules_certification_version_response_dto.g.dart';

/// InstitutionRulesCertificationVersionResponseDto
///
/// Properties:
/// * [id]
/// * [organizationId]
/// * [versionNo]
/// * [supersedesId]
/// * [sourceDocumentRef]
/// * [createdAt]
/// * [replayed] - True when the intent replayed a stored version.
/// * [programmeId]
/// * [regulatorAuthorityVersionId]
/// * [accreditorVocabularyVersionId]
/// * [compositionRule]
/// * [sourceDocumentDate] - Date of the source document, as the school recorded it.
@BuiltValue()
abstract class InstitutionRulesCertificationVersionResponseDto
    implements
        Built<InstitutionRulesCertificationVersionResponseDto,
            InstitutionRulesCertificationVersionResponseDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  @BuiltValueField(wireName: r'supersedes_id')
  String? get supersedesId;

  @BuiltValueField(wireName: r'source_document_ref')
  String get sourceDocumentRef;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  /// True when the intent replayed a stored version.
  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  @BuiltValueField(wireName: r'programme_id')
  String get programmeId;

  @BuiltValueField(wireName: r'regulator_authority_version_id')
  String get regulatorAuthorityVersionId;

  @BuiltValueField(wireName: r'accreditor_vocabulary_version_id')
  String get accreditorVocabularyVersionId;

  @BuiltValueField(wireName: r'composition_rule')
  InstitutionRulesCompositionRuleDto get compositionRule;

  /// Date of the source document, as the school recorded it.
  @BuiltValueField(wireName: r'source_document_date')
  Date? get sourceDocumentDate;

  InstitutionRulesCertificationVersionResponseDto._();

  factory InstitutionRulesCertificationVersionResponseDto(
          [void updates(
              InstitutionRulesCertificationVersionResponseDtoBuilder b)]) =
      _$InstitutionRulesCertificationVersionResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
          InstitutionRulesCertificationVersionResponseDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionRulesCertificationVersionResponseDto>
      get serializer =>
          _$InstitutionRulesCertificationVersionResponseDtoSerializer();
}

class _$InstitutionRulesCertificationVersionResponseDtoSerializer
    implements
        PrimitiveSerializer<InstitutionRulesCertificationVersionResponseDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionRulesCertificationVersionResponseDto,
    _$InstitutionRulesCertificationVersionResponseDto
  ];

  @override
  final String wireName = r'InstitutionRulesCertificationVersionResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionRulesCertificationVersionResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
    );
    yield r'supersedes_id';
    yield object.supersedesId == null
        ? null
        : serializers.serialize(
            object.supersedesId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'source_document_ref';
    yield serializers.serialize(
      object.sourceDocumentRef,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
    yield r'programme_id';
    yield serializers.serialize(
      object.programmeId,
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
    yield r'composition_rule';
    yield serializers.serialize(
      object.compositionRule,
      specifiedType: const FullType(InstitutionRulesCompositionRuleDto),
    );
    if (object.sourceDocumentDate != null) {
      yield r'source_document_date';
      yield serializers.serialize(
        object.sourceDocumentDate,
        specifiedType: const FullType.nullable(Date),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionRulesCertificationVersionResponseDto object, {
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
    required InstitutionRulesCertificationVersionResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'version_no':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.versionNo = valueDes;
          break;
        case r'supersedes_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.supersedesId = valueDes;
          break;
        case r'source_document_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.sourceDocumentRef = valueDes;
          break;
        case r'created_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.createdAt = valueDes;
          break;
        case r'replayed':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.replayed = valueDes;
          break;
        case r'programme_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.programmeId = valueDes;
          break;
        case r'regulator_authority_version_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.regulatorAuthorityVersionId = valueDes;
          break;
        case r'accreditor_vocabulary_version_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.accreditorVocabularyVersionId = valueDes;
          break;
        case r'composition_rule':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(InstitutionRulesCompositionRuleDto),
          ) as InstitutionRulesCompositionRuleDto;
          result.compositionRule.replace(valueDes);
          break;
        case r'source_document_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(Date),
          ) as Date?;
          if (valueDes == null) continue;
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
  InstitutionRulesCertificationVersionResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionRulesCertificationVersionResponseDtoBuilder();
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
