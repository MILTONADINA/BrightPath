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

part 'institution_rules_vocabulary_version_response_dto.g.dart';

/// InstitutionRulesVocabularyVersionResponseDto
///
/// Properties:
/// * [id]
/// * [organizationId]
/// * [versionNo]
/// * [supersedesId]
/// * [sourceDocumentRef]
/// * [createdAt]
/// * [replayed] - True when the intent replayed a stored version.
/// * [accreditorId]
/// * [accreditorName]
/// * [competencies]
/// * [resultTerms]
/// * [sourceDocumentDate] - Date of the source document, as the school recorded it.
@BuiltValue()
abstract class InstitutionRulesVocabularyVersionResponseDto
    implements
        Built<InstitutionRulesVocabularyVersionResponseDto,
            InstitutionRulesVocabularyVersionResponseDtoBuilder> {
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

  @BuiltValueField(wireName: r'accreditor_id')
  String get accreditorId;

  @BuiltValueField(wireName: r'accreditor_name')
  String get accreditorName;

  @BuiltValueField(wireName: r'competencies')
  BuiltList<InstitutionRulesCompetencyDto> get competencies;

  @BuiltValueField(wireName: r'result_terms')
  BuiltList<InstitutionRulesResultTermDto> get resultTerms;

  /// Date of the source document, as the school recorded it.
  @BuiltValueField(wireName: r'source_document_date')
  Date? get sourceDocumentDate;

  InstitutionRulesVocabularyVersionResponseDto._();

  factory InstitutionRulesVocabularyVersionResponseDto(
          [void updates(
              InstitutionRulesVocabularyVersionResponseDtoBuilder b)]) =
      _$InstitutionRulesVocabularyVersionResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
          InstitutionRulesVocabularyVersionResponseDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionRulesVocabularyVersionResponseDto>
      get serializer =>
          _$InstitutionRulesVocabularyVersionResponseDtoSerializer();
}

class _$InstitutionRulesVocabularyVersionResponseDtoSerializer
    implements
        PrimitiveSerializer<InstitutionRulesVocabularyVersionResponseDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionRulesVocabularyVersionResponseDto,
    _$InstitutionRulesVocabularyVersionResponseDto
  ];

  @override
  final String wireName = r'InstitutionRulesVocabularyVersionResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionRulesVocabularyVersionResponseDto object, {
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
    yield r'accreditor_id';
    yield serializers.serialize(
      object.accreditorId,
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
    InstitutionRulesVocabularyVersionResponseDto object, {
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
    required InstitutionRulesVocabularyVersionResponseDtoBuilder result,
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
        case r'accreditor_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.accreditorId = valueDes;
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
  InstitutionRulesVocabularyVersionResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionRulesVocabularyVersionResponseDtoBuilder();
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
