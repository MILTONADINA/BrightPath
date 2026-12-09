//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_placement_evidence_dto.g.dart';

/// RecordPlacementEvidenceDto
///
/// Properties:
/// * [subjectKind]
/// * [subjectId] - Industry site id (site) or placement id (plan)
/// * [evidenceClass]
/// * [version] - Next version for this subject and class (current + 1)
/// * [ownerUserId] - Owner as a user (data only; never grants authority)
/// * [ownerRole] - Owner as a role label (data only)
/// * [validFrom] - Validity start (ISO 8601)
/// * [validUntil] - Validity end (ISO 8601); expired when <= server now
/// * [digest] - Content digest of the evidence document
@BuiltValue()
abstract class RecordPlacementEvidenceDto
    implements
        Built<RecordPlacementEvidenceDto, RecordPlacementEvidenceDtoBuilder> {
  @BuiltValueField(wireName: r'subject_kind')
  RecordPlacementEvidenceDtoSubjectKindEnum get subjectKind;
  // enum subjectKindEnum {  site,  plan,  };

  /// Industry site id (site) or placement id (plan)
  @BuiltValueField(wireName: r'subject_id')
  String get subjectId;

  @BuiltValueField(wireName: r'evidence_class')
  RecordPlacementEvidenceDtoEvidenceClassEnum get evidenceClass;
  // enum evidenceClassEnum {  lawful_work_status,  safeguarding,  health_and_safety,  insurance,  accessibility,  effective_supervision,  data_ip_confidentiality,  complaints_and_emergency_contacts,  conflict_exploitation_controls,  };

  /// Next version for this subject and class (current + 1)
  @BuiltValueField(wireName: r'version')
  num get version;

  /// Owner as a user (data only; never grants authority)
  @BuiltValueField(wireName: r'owner_user_id')
  String? get ownerUserId;

  /// Owner as a role label (data only)
  @BuiltValueField(wireName: r'owner_role')
  String? get ownerRole;

  /// Validity start (ISO 8601)
  @BuiltValueField(wireName: r'valid_from')
  String get validFrom;

  /// Validity end (ISO 8601); expired when <= server now
  @BuiltValueField(wireName: r'valid_until')
  String get validUntil;

  /// Content digest of the evidence document
  @BuiltValueField(wireName: r'digest')
  String get digest;

  RecordPlacementEvidenceDto._();

  factory RecordPlacementEvidenceDto([
    void updates(RecordPlacementEvidenceDtoBuilder b),
  ]) = _$RecordPlacementEvidenceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordPlacementEvidenceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordPlacementEvidenceDto> get serializer =>
      _$RecordPlacementEvidenceDtoSerializer();
}

class _$RecordPlacementEvidenceDtoSerializer
    implements PrimitiveSerializer<RecordPlacementEvidenceDto> {
  @override
  final Iterable<Type> types = const [
    RecordPlacementEvidenceDto,
    _$RecordPlacementEvidenceDto,
  ];

  @override
  final String wireName = r'RecordPlacementEvidenceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordPlacementEvidenceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'subject_kind';
    yield serializers.serialize(
      object.subjectKind,
      specifiedType: const FullType(RecordPlacementEvidenceDtoSubjectKindEnum),
    );
    yield r'subject_id';
    yield serializers.serialize(
      object.subjectId,
      specifiedType: const FullType(String),
    );
    yield r'evidence_class';
    yield serializers.serialize(
      object.evidenceClass,
      specifiedType: const FullType(
        RecordPlacementEvidenceDtoEvidenceClassEnum,
      ),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    if (object.ownerUserId != null) {
      yield r'owner_user_id';
      yield serializers.serialize(
        object.ownerUserId,
        specifiedType: const FullType(String),
      );
    }
    if (object.ownerRole != null) {
      yield r'owner_role';
      yield serializers.serialize(
        object.ownerRole,
        specifiedType: const FullType(String),
      );
    }
    yield r'valid_from';
    yield serializers.serialize(
      object.validFrom,
      specifiedType: const FullType(String),
    );
    yield r'valid_until';
    yield serializers.serialize(
      object.validUntil,
      specifiedType: const FullType(String),
    );
    yield r'digest';
    yield serializers.serialize(
      object.digest,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordPlacementEvidenceDto object, {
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
    required RecordPlacementEvidenceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'subject_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordPlacementEvidenceDtoSubjectKindEnum,
                    ),
                  )
                  as RecordPlacementEvidenceDtoSubjectKindEnum;
          result.subjectKind = valueDes;
          break;
        case r'subject_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.subjectId = valueDes;
          break;
        case r'evidence_class':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordPlacementEvidenceDtoEvidenceClassEnum,
                    ),
                  )
                  as RecordPlacementEvidenceDtoEvidenceClassEnum;
          result.evidenceClass = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'owner_user_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.ownerUserId = valueDes;
          break;
        case r'owner_role':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.ownerRole = valueDes;
          break;
        case r'valid_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.validFrom = valueDes;
          break;
        case r'valid_until':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.validUntil = valueDes;
          break;
        case r'digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.digest = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordPlacementEvidenceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordPlacementEvidenceDtoBuilder();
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

class RecordPlacementEvidenceDtoSubjectKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'site')
  static const RecordPlacementEvidenceDtoSubjectKindEnum site =
      _$recordPlacementEvidenceDtoSubjectKindEnum_site;
  @BuiltValueEnumConst(wireName: r'plan')
  static const RecordPlacementEvidenceDtoSubjectKindEnum plan =
      _$recordPlacementEvidenceDtoSubjectKindEnum_plan;

  static Serializer<RecordPlacementEvidenceDtoSubjectKindEnum> get serializer =>
      _$recordPlacementEvidenceDtoSubjectKindEnumSerializer;

  const RecordPlacementEvidenceDtoSubjectKindEnum._(String name) : super(name);

  static BuiltSet<RecordPlacementEvidenceDtoSubjectKindEnum> get values =>
      _$recordPlacementEvidenceDtoSubjectKindEnumValues;
  static RecordPlacementEvidenceDtoSubjectKindEnum valueOf(String name) =>
      _$recordPlacementEvidenceDtoSubjectKindEnumValueOf(name);
}

class RecordPlacementEvidenceDtoEvidenceClassEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'lawful_work_status')
  static const RecordPlacementEvidenceDtoEvidenceClassEnum lawfulWorkStatus =
      _$recordPlacementEvidenceDtoEvidenceClassEnum_lawfulWorkStatus;
  @BuiltValueEnumConst(wireName: r'safeguarding')
  static const RecordPlacementEvidenceDtoEvidenceClassEnum safeguarding =
      _$recordPlacementEvidenceDtoEvidenceClassEnum_safeguarding;
  @BuiltValueEnumConst(wireName: r'health_and_safety')
  static const RecordPlacementEvidenceDtoEvidenceClassEnum healthAndSafety =
      _$recordPlacementEvidenceDtoEvidenceClassEnum_healthAndSafety;
  @BuiltValueEnumConst(wireName: r'insurance')
  static const RecordPlacementEvidenceDtoEvidenceClassEnum insurance =
      _$recordPlacementEvidenceDtoEvidenceClassEnum_insurance;
  @BuiltValueEnumConst(wireName: r'accessibility')
  static const RecordPlacementEvidenceDtoEvidenceClassEnum accessibility =
      _$recordPlacementEvidenceDtoEvidenceClassEnum_accessibility;
  @BuiltValueEnumConst(wireName: r'effective_supervision')
  static const RecordPlacementEvidenceDtoEvidenceClassEnum
  effectiveSupervision =
      _$recordPlacementEvidenceDtoEvidenceClassEnum_effectiveSupervision;
  @BuiltValueEnumConst(wireName: r'data_ip_confidentiality')
  static const RecordPlacementEvidenceDtoEvidenceClassEnum
  dataIpConfidentiality =
      _$recordPlacementEvidenceDtoEvidenceClassEnum_dataIpConfidentiality;
  @BuiltValueEnumConst(wireName: r'complaints_and_emergency_contacts')
  static const RecordPlacementEvidenceDtoEvidenceClassEnum
  complaintsAndEmergencyContacts =
      _$recordPlacementEvidenceDtoEvidenceClassEnum_complaintsAndEmergencyContacts;
  @BuiltValueEnumConst(wireName: r'conflict_exploitation_controls')
  static const RecordPlacementEvidenceDtoEvidenceClassEnum
  conflictExploitationControls =
      _$recordPlacementEvidenceDtoEvidenceClassEnum_conflictExploitationControls;

  static Serializer<RecordPlacementEvidenceDtoEvidenceClassEnum>
  get serializer => _$recordPlacementEvidenceDtoEvidenceClassEnumSerializer;

  const RecordPlacementEvidenceDtoEvidenceClassEnum._(String name)
    : super(name);

  static BuiltSet<RecordPlacementEvidenceDtoEvidenceClassEnum> get values =>
      _$recordPlacementEvidenceDtoEvidenceClassEnumValues;
  static RecordPlacementEvidenceDtoEvidenceClassEnum valueOf(String name) =>
      _$recordPlacementEvidenceDtoEvidenceClassEnumValueOf(name);
}
