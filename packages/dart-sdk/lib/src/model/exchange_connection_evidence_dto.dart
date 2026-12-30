//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'exchange_connection_evidence_dto.g.dart';

/// ExchangeConnectionEvidenceDto
///
/// Properties:
/// * [authoritativeSchemaVersion]
/// * [effectiveDate]
/// * [legalOwner]
/// * [identifierProvenanceMapping]
/// * [correctionRejectionSemantics]
/// * [minimumDisclosure]
/// * [signingEncryption]
/// * [sandboxCertification]
/// * [mixedVersionMigration]
/// * [reconciliation]
@BuiltValue()
abstract class ExchangeConnectionEvidenceDto
    implements
        Built<ExchangeConnectionEvidenceDto,
            ExchangeConnectionEvidenceDtoBuilder> {
  @BuiltValueField(wireName: r'authoritative_schema_version')
  String? get authoritativeSchemaVersion;

  @BuiltValueField(wireName: r'effective_date')
  String? get effectiveDate;

  @BuiltValueField(wireName: r'legal_owner')
  String? get legalOwner;

  @BuiltValueField(wireName: r'identifier_provenance_mapping')
  String? get identifierProvenanceMapping;

  @BuiltValueField(wireName: r'correction_rejection_semantics')
  String? get correctionRejectionSemantics;

  @BuiltValueField(wireName: r'minimum_disclosure')
  String? get minimumDisclosure;

  @BuiltValueField(wireName: r'signing_encryption')
  String? get signingEncryption;

  @BuiltValueField(wireName: r'sandbox_certification')
  String? get sandboxCertification;

  @BuiltValueField(wireName: r'mixed_version_migration')
  String? get mixedVersionMigration;

  @BuiltValueField(wireName: r'reconciliation')
  String? get reconciliation;

  ExchangeConnectionEvidenceDto._();

  factory ExchangeConnectionEvidenceDto(
          [void updates(ExchangeConnectionEvidenceDtoBuilder b)]) =
      _$ExchangeConnectionEvidenceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ExchangeConnectionEvidenceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ExchangeConnectionEvidenceDto> get serializer =>
      _$ExchangeConnectionEvidenceDtoSerializer();
}

class _$ExchangeConnectionEvidenceDtoSerializer
    implements PrimitiveSerializer<ExchangeConnectionEvidenceDto> {
  @override
  final Iterable<Type> types = const [
    ExchangeConnectionEvidenceDto,
    _$ExchangeConnectionEvidenceDto
  ];

  @override
  final String wireName = r'ExchangeConnectionEvidenceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ExchangeConnectionEvidenceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.authoritativeSchemaVersion != null) {
      yield r'authoritative_schema_version';
      yield serializers.serialize(
        object.authoritativeSchemaVersion,
        specifiedType: const FullType(String),
      );
    }
    if (object.effectiveDate != null) {
      yield r'effective_date';
      yield serializers.serialize(
        object.effectiveDate,
        specifiedType: const FullType(String),
      );
    }
    if (object.legalOwner != null) {
      yield r'legal_owner';
      yield serializers.serialize(
        object.legalOwner,
        specifiedType: const FullType(String),
      );
    }
    if (object.identifierProvenanceMapping != null) {
      yield r'identifier_provenance_mapping';
      yield serializers.serialize(
        object.identifierProvenanceMapping,
        specifiedType: const FullType(String),
      );
    }
    if (object.correctionRejectionSemantics != null) {
      yield r'correction_rejection_semantics';
      yield serializers.serialize(
        object.correctionRejectionSemantics,
        specifiedType: const FullType(String),
      );
    }
    if (object.minimumDisclosure != null) {
      yield r'minimum_disclosure';
      yield serializers.serialize(
        object.minimumDisclosure,
        specifiedType: const FullType(String),
      );
    }
    if (object.signingEncryption != null) {
      yield r'signing_encryption';
      yield serializers.serialize(
        object.signingEncryption,
        specifiedType: const FullType(String),
      );
    }
    if (object.sandboxCertification != null) {
      yield r'sandbox_certification';
      yield serializers.serialize(
        object.sandboxCertification,
        specifiedType: const FullType(String),
      );
    }
    if (object.mixedVersionMigration != null) {
      yield r'mixed_version_migration';
      yield serializers.serialize(
        object.mixedVersionMigration,
        specifiedType: const FullType(String),
      );
    }
    if (object.reconciliation != null) {
      yield r'reconciliation';
      yield serializers.serialize(
        object.reconciliation,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    ExchangeConnectionEvidenceDto object, {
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
    required ExchangeConnectionEvidenceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'authoritative_schema_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.authoritativeSchemaVersion = valueDes;
          break;
        case r'effective_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.effectiveDate = valueDes;
          break;
        case r'legal_owner':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.legalOwner = valueDes;
          break;
        case r'identifier_provenance_mapping':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.identifierProvenanceMapping = valueDes;
          break;
        case r'correction_rejection_semantics':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.correctionRejectionSemantics = valueDes;
          break;
        case r'minimum_disclosure':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.minimumDisclosure = valueDes;
          break;
        case r'signing_encryption':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.signingEncryption = valueDes;
          break;
        case r'sandbox_certification':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.sandboxCertification = valueDes;
          break;
        case r'mixed_version_migration':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.mixedVersionMigration = valueDes;
          break;
        case r'reconciliation':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reconciliation = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ExchangeConnectionEvidenceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ExchangeConnectionEvidenceDtoBuilder();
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
