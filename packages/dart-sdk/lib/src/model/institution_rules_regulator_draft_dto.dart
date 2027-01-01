//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_rules_regulator_draft_dto.g.dart';

/// InstitutionRulesRegulatorDraftDto
///
/// Properties:
/// * [organizationId] - Leaf school (ADR-006).
/// * [intentId] - Client intent id (idempotency).
/// * [baseVersionNo] - The latest version number the caller saw (0 for the first version). A stale value answers 409.
/// * [sourceDocumentRef] - Reference to the reviewed source document this version transcribes.
/// * [regulatorName]
/// * [jurisdictionCountry] - ISO 3166-1 alpha-2 code.
/// * [effectiveFrom]
/// * [sourceDocumentDate] - Date of the source document.
@BuiltValue()
abstract class InstitutionRulesRegulatorDraftDto
    implements
        Built<InstitutionRulesRegulatorDraftDto,
            InstitutionRulesRegulatorDraftDtoBuilder> {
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

  @BuiltValueField(wireName: r'regulator_name')
  String get regulatorName;

  /// ISO 3166-1 alpha-2 code.
  @BuiltValueField(wireName: r'jurisdiction_country')
  String get jurisdictionCountry;

  @BuiltValueField(wireName: r'effective_from')
  Date get effectiveFrom;

  /// Date of the source document.
  @BuiltValueField(wireName: r'source_document_date')
  Date get sourceDocumentDate;

  InstitutionRulesRegulatorDraftDto._();

  factory InstitutionRulesRegulatorDraftDto(
          [void updates(InstitutionRulesRegulatorDraftDtoBuilder b)]) =
      _$InstitutionRulesRegulatorDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionRulesRegulatorDraftDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionRulesRegulatorDraftDto> get serializer =>
      _$InstitutionRulesRegulatorDraftDtoSerializer();
}

class _$InstitutionRulesRegulatorDraftDtoSerializer
    implements PrimitiveSerializer<InstitutionRulesRegulatorDraftDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionRulesRegulatorDraftDto,
    _$InstitutionRulesRegulatorDraftDto
  ];

  @override
  final String wireName = r'InstitutionRulesRegulatorDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionRulesRegulatorDraftDto object, {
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
    yield r'regulator_name';
    yield serializers.serialize(
      object.regulatorName,
      specifiedType: const FullType(String),
    );
    yield r'jurisdiction_country';
    yield serializers.serialize(
      object.jurisdictionCountry,
      specifiedType: const FullType(String),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(Date),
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
    InstitutionRulesRegulatorDraftDto object, {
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
    required InstitutionRulesRegulatorDraftDtoBuilder result,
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
        case r'regulator_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.regulatorName = valueDes;
          break;
        case r'jurisdiction_country':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.jurisdictionCountry = valueDes;
          break;
        case r'effective_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(Date),
          ) as Date;
          result.effectiveFrom = valueDes;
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
  InstitutionRulesRegulatorDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionRulesRegulatorDraftDtoBuilder();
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
