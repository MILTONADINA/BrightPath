//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/evidence_provenance_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'published_policy_version_dto.g.dart';

/// PublishedPolicyVersionDto
///
/// Properties:
/// * [deadlinePolicyRef]
/// * [termsVersion]
/// * [allowedEvidencePurposes]
/// * [programmeId]
/// * [periodId]
/// * [capacity]
/// * [id]
/// * [organizationId]
/// * [version]
/// * [signedBy]
/// * [grantId]
/// * [signoffRef]
/// * [intentId]
/// * [reason]
/// * [effectiveFrom]
/// * [effectiveTo]
/// * [evidenceProvenance]
/// * [createdAt]
@BuiltValue()
abstract class PublishedPolicyVersionDto
    implements
        Built<PublishedPolicyVersionDto, PublishedPolicyVersionDtoBuilder> {
  @BuiltValueField(wireName: r'deadline_policy_ref')
  String? get deadlinePolicyRef;

  @BuiltValueField(wireName: r'terms_version')
  String? get termsVersion;

  @BuiltValueField(wireName: r'allowed_evidence_purposes')
  BuiltList<String>? get allowedEvidencePurposes;

  @BuiltValueField(wireName: r'programme_id')
  String? get programmeId;

  @BuiltValueField(wireName: r'period_id')
  String? get periodId;

  @BuiltValueField(wireName: r'capacity')
  int? get capacity;

  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'version')
  int get version;

  @BuiltValueField(wireName: r'signed_by')
  String get signedBy;

  @BuiltValueField(wireName: r'grant_id')
  String get grantId;

  @BuiltValueField(wireName: r'signoff_ref')
  String get signoffRef;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'effective_from')
  DateTime get effectiveFrom;

  @BuiltValueField(wireName: r'effective_to')
  DateTime? get effectiveTo;

  @BuiltValueField(wireName: r'evidence_provenance')
  BuiltList<EvidenceProvenanceDto> get evidenceProvenance;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  PublishedPolicyVersionDto._();

  factory PublishedPolicyVersionDto(
          [void updates(PublishedPolicyVersionDtoBuilder b)]) =
      _$PublishedPolicyVersionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PublishedPolicyVersionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PublishedPolicyVersionDto> get serializer =>
      _$PublishedPolicyVersionDtoSerializer();
}

class _$PublishedPolicyVersionDtoSerializer
    implements PrimitiveSerializer<PublishedPolicyVersionDto> {
  @override
  final Iterable<Type> types = const [
    PublishedPolicyVersionDto,
    _$PublishedPolicyVersionDto
  ];

  @override
  final String wireName = r'PublishedPolicyVersionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PublishedPolicyVersionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.deadlinePolicyRef != null) {
      yield r'deadline_policy_ref';
      yield serializers.serialize(
        object.deadlinePolicyRef,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.termsVersion != null) {
      yield r'terms_version';
      yield serializers.serialize(
        object.termsVersion,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.allowedEvidencePurposes != null) {
      yield r'allowed_evidence_purposes';
      yield serializers.serialize(
        object.allowedEvidencePurposes,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    if (object.programmeId != null) {
      yield r'programme_id';
      yield serializers.serialize(
        object.programmeId,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.periodId != null) {
      yield r'period_id';
      yield serializers.serialize(
        object.periodId,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.capacity != null) {
      yield r'capacity';
      yield serializers.serialize(
        object.capacity,
        specifiedType: const FullType.nullable(int),
      );
    }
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
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(int),
    );
    yield r'signed_by';
    yield serializers.serialize(
      object.signedBy,
      specifiedType: const FullType(String),
    );
    yield r'grant_id';
    yield serializers.serialize(
      object.grantId,
      specifiedType: const FullType(String),
    );
    yield r'signoff_ref';
    yield serializers.serialize(
      object.signoffRef,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(DateTime),
    );
    yield r'effective_to';
    yield object.effectiveTo == null
        ? null
        : serializers.serialize(
            object.effectiveTo,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'evidence_provenance';
    yield serializers.serialize(
      object.evidenceProvenance,
      specifiedType:
          const FullType(BuiltList, [FullType(EvidenceProvenanceDto)]),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PublishedPolicyVersionDto object, {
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
    required PublishedPolicyVersionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'deadline_policy_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.deadlinePolicyRef = valueDes;
          break;
        case r'terms_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.termsVersion = valueDes;
          break;
        case r'allowed_evidence_purposes':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.allowedEvidencePurposes.replace(valueDes);
          break;
        case r'programme_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.programmeId = valueDes;
          break;
        case r'period_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.periodId = valueDes;
          break;
        case r'capacity':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(int),
          ) as int?;
          if (valueDes == null) continue;
          result.capacity = valueDes;
          break;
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
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.version = valueDes;
          break;
        case r'signed_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.signedBy = valueDes;
          break;
        case r'grant_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.grantId = valueDes;
          break;
        case r'signoff_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.signoffRef = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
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
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
          result.effectiveTo = valueDes;
          break;
        case r'evidence_provenance':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(EvidenceProvenanceDto)]),
          ) as BuiltList<EvidenceProvenanceDto>;
          result.evidenceProvenance.replace(valueDes);
          break;
        case r'created_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PublishedPolicyVersionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PublishedPolicyVersionDtoBuilder();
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
