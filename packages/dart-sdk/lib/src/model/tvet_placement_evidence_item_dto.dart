//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_placement_evidence_item_dto.g.dart';

/// TvetPlacementEvidenceItemDto
///
/// Properties:
/// * [subjectKind]
/// * [evidenceClass]
/// * [status] - current, expired, or missing (absent, not yet valid, or no site linked: each blocks as if absent)
/// * [gapReason] - The approval/start evaluator reason; null when current
/// * [version] - Version of the latest record for this subject and class
/// * [ownerUserId]
/// * [ownerRole]
/// * [validFrom]
/// * [validUntil]
@BuiltValue()
abstract class TvetPlacementEvidenceItemDto
    implements
        Built<
          TvetPlacementEvidenceItemDto,
          TvetPlacementEvidenceItemDtoBuilder
        > {
  @BuiltValueField(wireName: r'subject_kind')
  TvetPlacementEvidenceItemDtoSubjectKindEnum get subjectKind;
  // enum subjectKindEnum {  site,  plan,  };

  @BuiltValueField(wireName: r'evidence_class')
  TvetPlacementEvidenceItemDtoEvidenceClassEnum get evidenceClass;
  // enum evidenceClassEnum {  lawful_work_status,  safeguarding,  health_and_safety,  insurance,  accessibility,  effective_supervision,  data_ip_confidentiality,  complaints_and_emergency_contacts,  conflict_exploitation_controls,  };

  /// current, expired, or missing (absent, not yet valid, or no site linked: each blocks as if absent)
  @BuiltValueField(wireName: r'status')
  TvetPlacementEvidenceItemDtoStatusEnum get status;
  // enum statusEnum {  current,  expired,  missing,  };

  /// The approval/start evaluator reason; null when current
  @BuiltValueField(wireName: r'gap_reason')
  TvetPlacementEvidenceItemDtoGapReasonEnum? get gapReason;
  // enum gapReasonEnum {  missing,  expired,  not_yet_valid,  no_site_linked,  };

  /// Version of the latest record for this subject and class
  @BuiltValueField(wireName: r'version')
  num? get version;

  @BuiltValueField(wireName: r'owner_user_id')
  String? get ownerUserId;

  @BuiltValueField(wireName: r'owner_role')
  String? get ownerRole;

  @BuiltValueField(wireName: r'valid_from')
  DateTime? get validFrom;

  @BuiltValueField(wireName: r'valid_until')
  DateTime? get validUntil;

  TvetPlacementEvidenceItemDto._();

  factory TvetPlacementEvidenceItemDto([
    void updates(TvetPlacementEvidenceItemDtoBuilder b),
  ]) = _$TvetPlacementEvidenceItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetPlacementEvidenceItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetPlacementEvidenceItemDto> get serializer =>
      _$TvetPlacementEvidenceItemDtoSerializer();
}

class _$TvetPlacementEvidenceItemDtoSerializer
    implements PrimitiveSerializer<TvetPlacementEvidenceItemDto> {
  @override
  final Iterable<Type> types = const [
    TvetPlacementEvidenceItemDto,
    _$TvetPlacementEvidenceItemDto,
  ];

  @override
  final String wireName = r'TvetPlacementEvidenceItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetPlacementEvidenceItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'subject_kind';
    yield serializers.serialize(
      object.subjectKind,
      specifiedType: const FullType(
        TvetPlacementEvidenceItemDtoSubjectKindEnum,
      ),
    );
    yield r'evidence_class';
    yield serializers.serialize(
      object.evidenceClass,
      specifiedType: const FullType(
        TvetPlacementEvidenceItemDtoEvidenceClassEnum,
      ),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(TvetPlacementEvidenceItemDtoStatusEnum),
    );
    yield r'gap_reason';
    yield object.gapReason == null
        ? null
        : serializers.serialize(
            object.gapReason,
            specifiedType: const FullType.nullable(
              TvetPlacementEvidenceItemDtoGapReasonEnum,
            ),
          );
    yield r'version';
    yield object.version == null
        ? null
        : serializers.serialize(
            object.version,
            specifiedType: const FullType.nullable(num),
          );
    yield r'owner_user_id';
    yield object.ownerUserId == null
        ? null
        : serializers.serialize(
            object.ownerUserId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'owner_role';
    yield object.ownerRole == null
        ? null
        : serializers.serialize(
            object.ownerRole,
            specifiedType: const FullType.nullable(String),
          );
    yield r'valid_from';
    yield object.validFrom == null
        ? null
        : serializers.serialize(
            object.validFrom,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'valid_until';
    yield object.validUntil == null
        ? null
        : serializers.serialize(
            object.validUntil,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    TvetPlacementEvidenceItemDto object, {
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
    required TvetPlacementEvidenceItemDtoBuilder result,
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
                      TvetPlacementEvidenceItemDtoSubjectKindEnum,
                    ),
                  )
                  as TvetPlacementEvidenceItemDtoSubjectKindEnum;
          result.subjectKind = valueDes;
          break;
        case r'evidence_class':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TvetPlacementEvidenceItemDtoEvidenceClassEnum,
                    ),
                  )
                  as TvetPlacementEvidenceItemDtoEvidenceClassEnum;
          result.evidenceClass = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TvetPlacementEvidenceItemDtoStatusEnum,
                    ),
                  )
                  as TvetPlacementEvidenceItemDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'gap_reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      TvetPlacementEvidenceItemDtoGapReasonEnum,
                    ),
                  )
                  as TvetPlacementEvidenceItemDtoGapReasonEnum?;
          if (valueDes == null) continue;
          result.gapReason = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.version = valueDes;
          break;
        case r'owner_user_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.ownerUserId = valueDes;
          break;
        case r'owner_role':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.ownerRole = valueDes;
          break;
        case r'valid_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.validFrom = valueDes;
          break;
        case r'valid_until':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.validUntil = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TvetPlacementEvidenceItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetPlacementEvidenceItemDtoBuilder();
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

class TvetPlacementEvidenceItemDtoSubjectKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'site')
  static const TvetPlacementEvidenceItemDtoSubjectKindEnum site =
      _$tvetPlacementEvidenceItemDtoSubjectKindEnum_site;
  @BuiltValueEnumConst(wireName: r'plan')
  static const TvetPlacementEvidenceItemDtoSubjectKindEnum plan =
      _$tvetPlacementEvidenceItemDtoSubjectKindEnum_plan;

  static Serializer<TvetPlacementEvidenceItemDtoSubjectKindEnum>
  get serializer => _$tvetPlacementEvidenceItemDtoSubjectKindEnumSerializer;

  const TvetPlacementEvidenceItemDtoSubjectKindEnum._(String name)
    : super(name);

  static BuiltSet<TvetPlacementEvidenceItemDtoSubjectKindEnum> get values =>
      _$tvetPlacementEvidenceItemDtoSubjectKindEnumValues;
  static TvetPlacementEvidenceItemDtoSubjectKindEnum valueOf(String name) =>
      _$tvetPlacementEvidenceItemDtoSubjectKindEnumValueOf(name);
}

class TvetPlacementEvidenceItemDtoEvidenceClassEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'lawful_work_status')
  static const TvetPlacementEvidenceItemDtoEvidenceClassEnum lawfulWorkStatus =
      _$tvetPlacementEvidenceItemDtoEvidenceClassEnum_lawfulWorkStatus;
  @BuiltValueEnumConst(wireName: r'safeguarding')
  static const TvetPlacementEvidenceItemDtoEvidenceClassEnum safeguarding =
      _$tvetPlacementEvidenceItemDtoEvidenceClassEnum_safeguarding;
  @BuiltValueEnumConst(wireName: r'health_and_safety')
  static const TvetPlacementEvidenceItemDtoEvidenceClassEnum healthAndSafety =
      _$tvetPlacementEvidenceItemDtoEvidenceClassEnum_healthAndSafety;
  @BuiltValueEnumConst(wireName: r'insurance')
  static const TvetPlacementEvidenceItemDtoEvidenceClassEnum insurance =
      _$tvetPlacementEvidenceItemDtoEvidenceClassEnum_insurance;
  @BuiltValueEnumConst(wireName: r'accessibility')
  static const TvetPlacementEvidenceItemDtoEvidenceClassEnum accessibility =
      _$tvetPlacementEvidenceItemDtoEvidenceClassEnum_accessibility;
  @BuiltValueEnumConst(wireName: r'effective_supervision')
  static const TvetPlacementEvidenceItemDtoEvidenceClassEnum
  effectiveSupervision =
      _$tvetPlacementEvidenceItemDtoEvidenceClassEnum_effectiveSupervision;
  @BuiltValueEnumConst(wireName: r'data_ip_confidentiality')
  static const TvetPlacementEvidenceItemDtoEvidenceClassEnum
  dataIpConfidentiality =
      _$tvetPlacementEvidenceItemDtoEvidenceClassEnum_dataIpConfidentiality;
  @BuiltValueEnumConst(wireName: r'complaints_and_emergency_contacts')
  static const TvetPlacementEvidenceItemDtoEvidenceClassEnum
  complaintsAndEmergencyContacts =
      _$tvetPlacementEvidenceItemDtoEvidenceClassEnum_complaintsAndEmergencyContacts;
  @BuiltValueEnumConst(wireName: r'conflict_exploitation_controls')
  static const TvetPlacementEvidenceItemDtoEvidenceClassEnum
  conflictExploitationControls =
      _$tvetPlacementEvidenceItemDtoEvidenceClassEnum_conflictExploitationControls;

  static Serializer<TvetPlacementEvidenceItemDtoEvidenceClassEnum>
  get serializer => _$tvetPlacementEvidenceItemDtoEvidenceClassEnumSerializer;

  const TvetPlacementEvidenceItemDtoEvidenceClassEnum._(String name)
    : super(name);

  static BuiltSet<TvetPlacementEvidenceItemDtoEvidenceClassEnum> get values =>
      _$tvetPlacementEvidenceItemDtoEvidenceClassEnumValues;
  static TvetPlacementEvidenceItemDtoEvidenceClassEnum valueOf(String name) =>
      _$tvetPlacementEvidenceItemDtoEvidenceClassEnumValueOf(name);
}

class TvetPlacementEvidenceItemDtoStatusEnum extends EnumClass {
  /// current, expired, or missing (absent, not yet valid, or no site linked: each blocks as if absent)
  @BuiltValueEnumConst(wireName: r'current')
  static const TvetPlacementEvidenceItemDtoStatusEnum current =
      _$tvetPlacementEvidenceItemDtoStatusEnum_current;

  /// current, expired, or missing (absent, not yet valid, or no site linked: each blocks as if absent)
  @BuiltValueEnumConst(wireName: r'expired')
  static const TvetPlacementEvidenceItemDtoStatusEnum expired =
      _$tvetPlacementEvidenceItemDtoStatusEnum_expired;

  /// current, expired, or missing (absent, not yet valid, or no site linked: each blocks as if absent)
  @BuiltValueEnumConst(wireName: r'missing')
  static const TvetPlacementEvidenceItemDtoStatusEnum missing =
      _$tvetPlacementEvidenceItemDtoStatusEnum_missing;

  static Serializer<TvetPlacementEvidenceItemDtoStatusEnum> get serializer =>
      _$tvetPlacementEvidenceItemDtoStatusEnumSerializer;

  const TvetPlacementEvidenceItemDtoStatusEnum._(String name) : super(name);

  static BuiltSet<TvetPlacementEvidenceItemDtoStatusEnum> get values =>
      _$tvetPlacementEvidenceItemDtoStatusEnumValues;
  static TvetPlacementEvidenceItemDtoStatusEnum valueOf(String name) =>
      _$tvetPlacementEvidenceItemDtoStatusEnumValueOf(name);
}

class TvetPlacementEvidenceItemDtoGapReasonEnum extends EnumClass {
  /// The approval/start evaluator reason; null when current
  @BuiltValueEnumConst(wireName: r'missing')
  static const TvetPlacementEvidenceItemDtoGapReasonEnum missing =
      _$tvetPlacementEvidenceItemDtoGapReasonEnum_missing;

  /// The approval/start evaluator reason; null when current
  @BuiltValueEnumConst(wireName: r'expired')
  static const TvetPlacementEvidenceItemDtoGapReasonEnum expired =
      _$tvetPlacementEvidenceItemDtoGapReasonEnum_expired;

  /// The approval/start evaluator reason; null when current
  @BuiltValueEnumConst(wireName: r'not_yet_valid')
  static const TvetPlacementEvidenceItemDtoGapReasonEnum notYetValid =
      _$tvetPlacementEvidenceItemDtoGapReasonEnum_notYetValid;

  /// The approval/start evaluator reason; null when current
  @BuiltValueEnumConst(wireName: r'no_site_linked')
  static const TvetPlacementEvidenceItemDtoGapReasonEnum noSiteLinked =
      _$tvetPlacementEvidenceItemDtoGapReasonEnum_noSiteLinked;

  static Serializer<TvetPlacementEvidenceItemDtoGapReasonEnum> get serializer =>
      _$tvetPlacementEvidenceItemDtoGapReasonEnumSerializer;

  const TvetPlacementEvidenceItemDtoGapReasonEnum._(String name) : super(name);

  static BuiltSet<TvetPlacementEvidenceItemDtoGapReasonEnum> get values =>
      _$tvetPlacementEvidenceItemDtoGapReasonEnumValues;
  static TvetPlacementEvidenceItemDtoGapReasonEnum valueOf(String name) =>
      _$tvetPlacementEvidenceItemDtoGapReasonEnumValueOf(name);
}
