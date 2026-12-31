//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/evidence_provenance_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'publish_evidence_criteria_dto.g.dart';

/// PublishEvidenceCriteriaDto
///
/// Properties:
/// * [allowedEvidencePurposes]
/// * [deadlinePolicyRef]
/// * [intentId]
/// * [baseVersion]
/// * [grantId] - The caller's own naming grant, from GET records
/// * [signoffRef]
/// * [reason]
/// * [effectiveFrom]
/// * [effectiveTo]
/// * [evidenceProvenance]
@BuiltValue()
abstract class PublishEvidenceCriteriaDto
    implements
        Built<PublishEvidenceCriteriaDto, PublishEvidenceCriteriaDtoBuilder> {
  @BuiltValueField(wireName: r'allowed_evidence_purposes')
  BuiltList<String> get allowedEvidencePurposes;

  @BuiltValueField(wireName: r'deadline_policy_ref')
  String get deadlinePolicyRef;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'base_version')
  int get baseVersion;

  /// The caller's own naming grant, from GET records
  @BuiltValueField(wireName: r'grant_id')
  String get grantId;

  @BuiltValueField(wireName: r'signoff_ref')
  String get signoffRef;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'effective_from')
  DateTime get effectiveFrom;

  @BuiltValueField(wireName: r'effective_to')
  DateTime? get effectiveTo;

  @BuiltValueField(wireName: r'evidence_provenance')
  BuiltList<EvidenceProvenanceDto> get evidenceProvenance;

  PublishEvidenceCriteriaDto._();

  factory PublishEvidenceCriteriaDto(
          [void updates(PublishEvidenceCriteriaDtoBuilder b)]) =
      _$PublishEvidenceCriteriaDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PublishEvidenceCriteriaDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PublishEvidenceCriteriaDto> get serializer =>
      _$PublishEvidenceCriteriaDtoSerializer();
}

class _$PublishEvidenceCriteriaDtoSerializer
    implements PrimitiveSerializer<PublishEvidenceCriteriaDto> {
  @override
  final Iterable<Type> types = const [
    PublishEvidenceCriteriaDto,
    _$PublishEvidenceCriteriaDto
  ];

  @override
  final String wireName = r'PublishEvidenceCriteriaDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PublishEvidenceCriteriaDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'allowed_evidence_purposes';
    yield serializers.serialize(
      object.allowedEvidencePurposes,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'deadline_policy_ref';
    yield serializers.serialize(
      object.deadlinePolicyRef,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(int),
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
  }

  @override
  Object serialize(
    Serializers serializers,
    PublishEvidenceCriteriaDto object, {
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
    required PublishEvidenceCriteriaDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'allowed_evidence_purposes':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.allowedEvidencePurposes.replace(valueDes);
          break;
        case r'deadline_policy_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.deadlinePolicyRef = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'base_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.baseVersion = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PublishEvidenceCriteriaDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PublishEvidenceCriteriaDtoBuilder();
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
