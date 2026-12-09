//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'change_assessment_dto.g.dart';

/// ChangeAssessmentDto
///
/// Properties:
/// * [organizationId]
/// * [periodId] - Academic period (terms.id)
/// * [subjectId] - Subject (subjects.id)
/// * [cohortId] - Cohort (classes.id)
/// * [componentKey]
/// * [policyVersionId] - Bound, current grading policy version
/// * [maxScore] - Maximum score, decimal string
/// * [unit]
/// * [weight] - Weight in percentage points, decimal string
/// * [assessmentDate]
/// * [responsibleActorIds] - Responsible actors (FR-002). Each must hold a live assignment for this subject, cohort and period in this school (422 RESPONSIBLE_ACTOR_INVALID).
/// * [intentId] - Stable intent id; part of the effect digest bound to the Idempotency-Key (FR-005)
/// * [baseVersion] - Current version the author based the change on
@BuiltValue()
abstract class ChangeAssessmentDto
    implements Built<ChangeAssessmentDto, ChangeAssessmentDtoBuilder> {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Academic period (terms.id)
  @BuiltValueField(wireName: r'period_id')
  String get periodId;

  /// Subject (subjects.id)
  @BuiltValueField(wireName: r'subject_id')
  String get subjectId;

  /// Cohort (classes.id)
  @BuiltValueField(wireName: r'cohort_id')
  String get cohortId;

  @BuiltValueField(wireName: r'component_key')
  String get componentKey;

  /// Bound, current grading policy version
  @BuiltValueField(wireName: r'policy_version_id')
  String get policyVersionId;

  /// Maximum score, decimal string
  @BuiltValueField(wireName: r'max_score')
  String get maxScore;

  @BuiltValueField(wireName: r'unit')
  String get unit;

  /// Weight in percentage points, decimal string
  @BuiltValueField(wireName: r'weight')
  String get weight;

  @BuiltValueField(wireName: r'assessment_date')
  Date get assessmentDate;

  /// Responsible actors (FR-002). Each must hold a live assignment for this subject, cohort and period in this school (422 RESPONSIBLE_ACTOR_INVALID).
  @BuiltValueField(wireName: r'responsible_actor_ids')
  BuiltList<String> get responsibleActorIds;

  /// Stable intent id; part of the effect digest bound to the Idempotency-Key (FR-005)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Current version the author based the change on
  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  ChangeAssessmentDto._();

  factory ChangeAssessmentDto([void updates(ChangeAssessmentDtoBuilder b)]) =
      _$ChangeAssessmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ChangeAssessmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ChangeAssessmentDto> get serializer =>
      _$ChangeAssessmentDtoSerializer();
}

class _$ChangeAssessmentDtoSerializer
    implements PrimitiveSerializer<ChangeAssessmentDto> {
  @override
  final Iterable<Type> types = const [
    ChangeAssessmentDto,
    _$ChangeAssessmentDto,
  ];

  @override
  final String wireName = r'ChangeAssessmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ChangeAssessmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'period_id';
    yield serializers.serialize(
      object.periodId,
      specifiedType: const FullType(String),
    );
    yield r'subject_id';
    yield serializers.serialize(
      object.subjectId,
      specifiedType: const FullType(String),
    );
    yield r'cohort_id';
    yield serializers.serialize(
      object.cohortId,
      specifiedType: const FullType(String),
    );
    yield r'component_key';
    yield serializers.serialize(
      object.componentKey,
      specifiedType: const FullType(String),
    );
    yield r'policy_version_id';
    yield serializers.serialize(
      object.policyVersionId,
      specifiedType: const FullType(String),
    );
    yield r'max_score';
    yield serializers.serialize(
      object.maxScore,
      specifiedType: const FullType(String),
    );
    yield r'unit';
    yield serializers.serialize(
      object.unit,
      specifiedType: const FullType(String),
    );
    yield r'weight';
    yield serializers.serialize(
      object.weight,
      specifiedType: const FullType(String),
    );
    yield r'assessment_date';
    yield serializers.serialize(
      object.assessmentDate,
      specifiedType: const FullType(Date),
    );
    yield r'responsible_actor_ids';
    yield serializers.serialize(
      object.responsibleActorIds,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ChangeAssessmentDto object, {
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
    required ChangeAssessmentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'period_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.periodId = valueDes;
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
        case r'cohort_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.cohortId = valueDes;
          break;
        case r'component_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.componentKey = valueDes;
          break;
        case r'policy_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.policyVersionId = valueDes;
          break;
        case r'max_score':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.maxScore = valueDes;
          break;
        case r'unit':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.unit = valueDes;
          break;
        case r'weight':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.weight = valueDes;
          break;
        case r'assessment_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.assessmentDate = valueDes;
          break;
        case r'responsible_actor_ids':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.responsibleActorIds.replace(valueDes);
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
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ChangeAssessmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ChangeAssessmentDtoBuilder();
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
