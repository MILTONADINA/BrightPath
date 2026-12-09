//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_contribution_complete_request_dto.g.dart';

/// AlumniContributionCompleteRequestDto
///
/// Properties:
/// * [intentId] - Client intent identifier for idempotent replay
/// * [expectedVersion] - Version the caller last saw (compare-and-swap)
/// * [evidenceReference] - In-kind only: independent custody evidence reference
/// * [custodyOutcome] - In-kind only: custody actually confirmed by the evidence
/// * [relationshipVersionId] - Current principal-to-alumnus relationship version, re-checked by every transition of either family (FR-003); required
/// * [completionEvidenceRef] - Engagement only: independent evidence that the service was performed (required)
@BuiltValue()
abstract class AlumniContributionCompleteRequestDto
    implements
        Built<
          AlumniContributionCompleteRequestDto,
          AlumniContributionCompleteRequestDtoBuilder
        > {
  /// Client intent identifier for idempotent replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Version the caller last saw (compare-and-swap)
  @BuiltValueField(wireName: r'expected_version')
  num? get expectedVersion;

  /// In-kind only: independent custody evidence reference
  @BuiltValueField(wireName: r'evidence_reference')
  String? get evidenceReference;

  /// In-kind only: custody actually confirmed by the evidence
  @BuiltValueField(wireName: r'custody_outcome')
  AlumniContributionCompleteRequestDtoCustodyOutcomeEnum? get custodyOutcome;
  // enum custodyOutcomeEnum {  received,  partially_received,  };

  /// Current principal-to-alumnus relationship version, re-checked by every transition of either family (FR-003); required
  @BuiltValueField(wireName: r'relationship_version_id')
  String? get relationshipVersionId;

  /// Engagement only: independent evidence that the service was performed (required)
  @BuiltValueField(wireName: r'completion_evidence_ref')
  String? get completionEvidenceRef;

  AlumniContributionCompleteRequestDto._();

  factory AlumniContributionCompleteRequestDto([
    void updates(AlumniContributionCompleteRequestDtoBuilder b),
  ]) = _$AlumniContributionCompleteRequestDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniContributionCompleteRequestDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniContributionCompleteRequestDto> get serializer =>
      _$AlumniContributionCompleteRequestDtoSerializer();
}

class _$AlumniContributionCompleteRequestDtoSerializer
    implements PrimitiveSerializer<AlumniContributionCompleteRequestDto> {
  @override
  final Iterable<Type> types = const [
    AlumniContributionCompleteRequestDto,
    _$AlumniContributionCompleteRequestDto,
  ];

  @override
  final String wireName = r'AlumniContributionCompleteRequestDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniContributionCompleteRequestDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    if (object.expectedVersion != null) {
      yield r'expected_version';
      yield serializers.serialize(
        object.expectedVersion,
        specifiedType: const FullType(num),
      );
    }
    if (object.evidenceReference != null) {
      yield r'evidence_reference';
      yield serializers.serialize(
        object.evidenceReference,
        specifiedType: const FullType(String),
      );
    }
    if (object.custodyOutcome != null) {
      yield r'custody_outcome';
      yield serializers.serialize(
        object.custodyOutcome,
        specifiedType: const FullType(
          AlumniContributionCompleteRequestDtoCustodyOutcomeEnum,
        ),
      );
    }
    if (object.relationshipVersionId != null) {
      yield r'relationship_version_id';
      yield serializers.serialize(
        object.relationshipVersionId,
        specifiedType: const FullType(String),
      );
    }
    if (object.completionEvidenceRef != null) {
      yield r'completion_evidence_ref';
      yield serializers.serialize(
        object.completionEvidenceRef,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniContributionCompleteRequestDto object, {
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
    required AlumniContributionCompleteRequestDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'expected_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expectedVersion = valueDes;
          break;
        case r'evidence_reference':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceReference = valueDes;
          break;
        case r'custody_outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniContributionCompleteRequestDtoCustodyOutcomeEnum,
                    ),
                  )
                  as AlumniContributionCompleteRequestDtoCustodyOutcomeEnum;
          result.custodyOutcome = valueDes;
          break;
        case r'relationship_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.relationshipVersionId = valueDes;
          break;
        case r'completion_evidence_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.completionEvidenceRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniContributionCompleteRequestDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniContributionCompleteRequestDtoBuilder();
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

class AlumniContributionCompleteRequestDtoCustodyOutcomeEnum extends EnumClass {
  /// In-kind only: custody actually confirmed by the evidence
  @BuiltValueEnumConst(wireName: r'received')
  static const AlumniContributionCompleteRequestDtoCustodyOutcomeEnum received =
      _$alumniContributionCompleteRequestDtoCustodyOutcomeEnum_received;

  /// In-kind only: custody actually confirmed by the evidence
  @BuiltValueEnumConst(wireName: r'partially_received')
  static const AlumniContributionCompleteRequestDtoCustodyOutcomeEnum
  partiallyReceived =
      _$alumniContributionCompleteRequestDtoCustodyOutcomeEnum_partiallyReceived;

  static Serializer<AlumniContributionCompleteRequestDtoCustodyOutcomeEnum>
  get serializer =>
      _$alumniContributionCompleteRequestDtoCustodyOutcomeEnumSerializer;

  const AlumniContributionCompleteRequestDtoCustodyOutcomeEnum._(String name)
    : super(name);

  static BuiltSet<AlumniContributionCompleteRequestDtoCustodyOutcomeEnum>
  get values => _$alumniContributionCompleteRequestDtoCustodyOutcomeEnumValues;
  static AlumniContributionCompleteRequestDtoCustodyOutcomeEnum valueOf(
    String name,
  ) => _$alumniContributionCompleteRequestDtoCustodyOutcomeEnumValueOf(name);
}
