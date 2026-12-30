//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/exchange_connection_evidence_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'exchange_connection_source_dto.g.dart';

/// ExchangeConnectionSourceDto
///
/// Properties:
/// * [sourceRef]
/// * [sourceVersion]
/// * [publicationVersion]
/// * [supersedesId]
/// * [effectiveFrom] - Source validity start
/// * [effectiveTo] - Source validity end
/// * [provenanceRef]
/// * [reason]
/// * [connection]
/// * [kind]
/// * [legalOwner]
/// * [certificationRef]
/// * [schemaAuthorityRef]
/// * [correctionContractRef]
/// * [disclosureContractRef]
/// * [evidence]
@BuiltValue()
abstract class ExchangeConnectionSourceDto
    implements
        Built<ExchangeConnectionSourceDto, ExchangeConnectionSourceDtoBuilder> {
  @BuiltValueField(wireName: r'source_ref')
  String get sourceRef;

  @BuiltValueField(wireName: r'source_version')
  num get sourceVersion;

  @BuiltValueField(wireName: r'publication_version')
  num get publicationVersion;

  @BuiltValueField(wireName: r'supersedes_id')
  String? get supersedesId;

  /// Source validity start
  @BuiltValueField(wireName: r'effective_from')
  DateTime get effectiveFrom;

  /// Source validity end
  @BuiltValueField(wireName: r'effective_to')
  DateTime get effectiveTo;

  @BuiltValueField(wireName: r'provenance_ref')
  String get provenanceRef;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'connection')
  String get connection;

  @BuiltValueField(wireName: r'kind')
  ExchangeConnectionSourceDtoKindEnum get kind;
  // enum kindEnum {  government_exam,  government_tax,  accounting_gl,  lms_lti_scorm,  identity_registry,  };

  @BuiltValueField(wireName: r'legal_owner')
  String get legalOwner;

  @BuiltValueField(wireName: r'certification_ref')
  String get certificationRef;

  @BuiltValueField(wireName: r'schema_authority_ref')
  String get schemaAuthorityRef;

  @BuiltValueField(wireName: r'correction_contract_ref')
  String get correctionContractRef;

  @BuiltValueField(wireName: r'disclosure_contract_ref')
  String get disclosureContractRef;

  @BuiltValueField(wireName: r'evidence')
  ExchangeConnectionEvidenceDto? get evidence;

  ExchangeConnectionSourceDto._();

  factory ExchangeConnectionSourceDto(
          [void updates(ExchangeConnectionSourceDtoBuilder b)]) =
      _$ExchangeConnectionSourceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ExchangeConnectionSourceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ExchangeConnectionSourceDto> get serializer =>
      _$ExchangeConnectionSourceDtoSerializer();
}

class _$ExchangeConnectionSourceDtoSerializer
    implements PrimitiveSerializer<ExchangeConnectionSourceDto> {
  @override
  final Iterable<Type> types = const [
    ExchangeConnectionSourceDto,
    _$ExchangeConnectionSourceDto
  ];

  @override
  final String wireName = r'ExchangeConnectionSourceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ExchangeConnectionSourceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'source_ref';
    yield serializers.serialize(
      object.sourceRef,
      specifiedType: const FullType(String),
    );
    yield r'source_version';
    yield serializers.serialize(
      object.sourceVersion,
      specifiedType: const FullType(num),
    );
    yield r'publication_version';
    yield serializers.serialize(
      object.publicationVersion,
      specifiedType: const FullType(num),
    );
    if (object.supersedesId != null) {
      yield r'supersedes_id';
      yield serializers.serialize(
        object.supersedesId,
        specifiedType: const FullType(String),
      );
    }
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(DateTime),
    );
    yield r'effective_to';
    yield serializers.serialize(
      object.effectiveTo,
      specifiedType: const FullType(DateTime),
    );
    yield r'provenance_ref';
    yield serializers.serialize(
      object.provenanceRef,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'connection';
    yield serializers.serialize(
      object.connection,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(ExchangeConnectionSourceDtoKindEnum),
    );
    yield r'legal_owner';
    yield serializers.serialize(
      object.legalOwner,
      specifiedType: const FullType(String),
    );
    yield r'certification_ref';
    yield serializers.serialize(
      object.certificationRef,
      specifiedType: const FullType(String),
    );
    yield r'schema_authority_ref';
    yield serializers.serialize(
      object.schemaAuthorityRef,
      specifiedType: const FullType(String),
    );
    yield r'correction_contract_ref';
    yield serializers.serialize(
      object.correctionContractRef,
      specifiedType: const FullType(String),
    );
    yield r'disclosure_contract_ref';
    yield serializers.serialize(
      object.disclosureContractRef,
      specifiedType: const FullType(String),
    );
    if (object.evidence != null) {
      yield r'evidence';
      yield serializers.serialize(
        object.evidence,
        specifiedType: const FullType(ExchangeConnectionEvidenceDto),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    ExchangeConnectionSourceDto object, {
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
    required ExchangeConnectionSourceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'source_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.sourceRef = valueDes;
          break;
        case r'source_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.sourceVersion = valueDes;
          break;
        case r'publication_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.publicationVersion = valueDes;
          break;
        case r'supersedes_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.supersedesId = valueDes;
          break;
        case r'effective_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveFrom = valueDes;
          break;
        case r'effective_to':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveTo = valueDes;
          break;
        case r'provenance_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.provenanceRef = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'connection':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.connection = valueDes;
          break;
        case r'kind':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(ExchangeConnectionSourceDtoKindEnum),
          ) as ExchangeConnectionSourceDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'legal_owner':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.legalOwner = valueDes;
          break;
        case r'certification_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.certificationRef = valueDes;
          break;
        case r'schema_authority_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.schemaAuthorityRef = valueDes;
          break;
        case r'correction_contract_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.correctionContractRef = valueDes;
          break;
        case r'disclosure_contract_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.disclosureContractRef = valueDes;
          break;
        case r'evidence':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(ExchangeConnectionEvidenceDto),
          ) as ExchangeConnectionEvidenceDto;
          result.evidence.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ExchangeConnectionSourceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ExchangeConnectionSourceDtoBuilder();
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

class ExchangeConnectionSourceDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'government_exam')
  static const ExchangeConnectionSourceDtoKindEnum governmentExam =
      _$exchangeConnectionSourceDtoKindEnum_governmentExam;
  @BuiltValueEnumConst(wireName: r'government_tax')
  static const ExchangeConnectionSourceDtoKindEnum governmentTax =
      _$exchangeConnectionSourceDtoKindEnum_governmentTax;
  @BuiltValueEnumConst(wireName: r'accounting_gl')
  static const ExchangeConnectionSourceDtoKindEnum accountingGl =
      _$exchangeConnectionSourceDtoKindEnum_accountingGl;
  @BuiltValueEnumConst(wireName: r'lms_lti_scorm')
  static const ExchangeConnectionSourceDtoKindEnum lmsLtiScorm =
      _$exchangeConnectionSourceDtoKindEnum_lmsLtiScorm;
  @BuiltValueEnumConst(wireName: r'identity_registry')
  static const ExchangeConnectionSourceDtoKindEnum identityRegistry =
      _$exchangeConnectionSourceDtoKindEnum_identityRegistry;

  static Serializer<ExchangeConnectionSourceDtoKindEnum> get serializer =>
      _$exchangeConnectionSourceDtoKindEnumSerializer;

  const ExchangeConnectionSourceDtoKindEnum._(String name) : super(name);

  static BuiltSet<ExchangeConnectionSourceDtoKindEnum> get values =>
      _$exchangeConnectionSourceDtoKindEnumValues;
  static ExchangeConnectionSourceDtoKindEnum valueOf(String name) =>
      _$exchangeConnectionSourceDtoKindEnumValueOf(name);
}
