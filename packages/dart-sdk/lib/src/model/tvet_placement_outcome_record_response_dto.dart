//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/staff_work_leave_assessment_version_dto_source_refs.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_placement_outcome_record_response_dto.g.dart';

/// TvetPlacementOutcomeRecordResponseDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [organizationId]
/// * [createdAt]
/// * [intentId]
/// * [reason]
/// * [schemaVersion]
/// * [placementId]
/// * [outcomeKind]
/// * [baseVersion]
/// * [evidenceRefs]
/// * [ruleSnapshot]
/// * [decidedBy]
/// * [supersedes]
@BuiltValue()
abstract class TvetPlacementOutcomeRecordResponseDto
    implements
        Built<
          TvetPlacementOutcomeRecordResponseDto,
          TvetPlacementOutcomeRecordResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'schema_version')
  num? get schemaVersion;

  @BuiltValueField(wireName: r'placement_id')
  String get placementId;

  @BuiltValueField(wireName: r'outcome_kind')
  String get outcomeKind;

  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  @BuiltValueField(wireName: r'evidence_refs')
  StaffWorkLeaveAssessmentVersionDtoSourceRefs? get evidenceRefs;

  @BuiltValueField(wireName: r'rule_snapshot')
  StaffWorkLeaveAssessmentVersionDtoSourceRefs? get ruleSnapshot;

  @BuiltValueField(wireName: r'decided_by')
  String get decidedBy;

  @BuiltValueField(wireName: r'supersedes')
  String? get supersedes;

  TvetPlacementOutcomeRecordResponseDto._();

  factory TvetPlacementOutcomeRecordResponseDto([
    void updates(TvetPlacementOutcomeRecordResponseDtoBuilder b),
  ]) = _$TvetPlacementOutcomeRecordResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetPlacementOutcomeRecordResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetPlacementOutcomeRecordResponseDto> get serializer =>
      _$TvetPlacementOutcomeRecordResponseDtoSerializer();
}

class _$TvetPlacementOutcomeRecordResponseDtoSerializer
    implements PrimitiveSerializer<TvetPlacementOutcomeRecordResponseDto> {
  @override
  final Iterable<Type> types = const [
    TvetPlacementOutcomeRecordResponseDto,
    _$TvetPlacementOutcomeRecordResponseDto,
  ];

  @override
  final String wireName = r'TvetPlacementOutcomeRecordResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetPlacementOutcomeRecordResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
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
    yield r'schema_version';
    yield object.schemaVersion == null
        ? null
        : serializers.serialize(
            object.schemaVersion,
            specifiedType: const FullType.nullable(num),
          );
    yield r'placement_id';
    yield serializers.serialize(
      object.placementId,
      specifiedType: const FullType(String),
    );
    yield r'outcome_kind';
    yield serializers.serialize(
      object.outcomeKind,
      specifiedType: const FullType(String),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    yield r'evidence_refs';
    yield object.evidenceRefs == null
        ? null
        : serializers.serialize(
            object.evidenceRefs,
            specifiedType: const FullType.nullable(
              StaffWorkLeaveAssessmentVersionDtoSourceRefs,
            ),
          );
    yield r'rule_snapshot';
    yield object.ruleSnapshot == null
        ? null
        : serializers.serialize(
            object.ruleSnapshot,
            specifiedType: const FullType.nullable(
              StaffWorkLeaveAssessmentVersionDtoSourceRefs,
            ),
          );
    yield r'decided_by';
    yield serializers.serialize(
      object.decidedBy,
      specifiedType: const FullType(String),
    );
    yield r'supersedes';
    yield object.supersedes == null
        ? null
        : serializers.serialize(
            object.supersedes,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    TvetPlacementOutcomeRecordResponseDto object, {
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
    required TvetPlacementOutcomeRecordResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        case r'schema_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.schemaVersion = valueDes;
          break;
        case r'placement_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.placementId = valueDes;
          break;
        case r'outcome_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.outcomeKind = valueDes;
          break;
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
          break;
        case r'evidence_refs':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      StaffWorkLeaveAssessmentVersionDtoSourceRefs,
                    ),
                  )
                  as StaffWorkLeaveAssessmentVersionDtoSourceRefs?;
          if (valueDes == null) continue;
          result.evidenceRefs.replace(valueDes);
          break;
        case r'rule_snapshot':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      StaffWorkLeaveAssessmentVersionDtoSourceRefs,
                    ),
                  )
                  as StaffWorkLeaveAssessmentVersionDtoSourceRefs?;
          if (valueDes == null) continue;
          result.ruleSnapshot.replace(valueDes);
          break;
        case r'decided_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.decidedBy = valueDes;
          break;
        case r'supersedes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.supersedes = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TvetPlacementOutcomeRecordResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetPlacementOutcomeRecordResponseDtoBuilder();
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
