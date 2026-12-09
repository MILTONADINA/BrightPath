//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'change_assessment_response_dto.g.dart';

/// ChangeAssessmentResponseDto
///
/// Properties:
/// * [definitionId]
/// * [organizationId]
/// * [periodId]
/// * [subjectId]
/// * [cohortId]
/// * [componentKey]
/// * [version]
/// * [supersedesVersion]
/// * [policyVersionId]
/// * [maxScore]
/// * [unit]
/// * [weight]
/// * [assessmentDate]
/// * [responsibleActorIds] - Responsible actors of this version (FR-002); empty only for a version written before actors were recorded
/// * [inUse] - True when grades already reference the prior version
/// * [priorVersionRetained] - Always true: version N stays readable
@BuiltValue()
abstract class ChangeAssessmentResponseDto
    implements
        Built<ChangeAssessmentResponseDto, ChangeAssessmentResponseDtoBuilder> {
  @BuiltValueField(wireName: r'definition_id')
  String get definitionId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'period_id')
  String get periodId;

  @BuiltValueField(wireName: r'subject_id')
  String get subjectId;

  @BuiltValueField(wireName: r'cohort_id')
  String get cohortId;

  @BuiltValueField(wireName: r'component_key')
  String get componentKey;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'supersedes_version')
  num? get supersedesVersion;

  @BuiltValueField(wireName: r'policy_version_id')
  String get policyVersionId;

  @BuiltValueField(wireName: r'max_score')
  String get maxScore;

  @BuiltValueField(wireName: r'unit')
  String get unit;

  @BuiltValueField(wireName: r'weight')
  String get weight;

  @BuiltValueField(wireName: r'assessment_date')
  Date get assessmentDate;

  /// Responsible actors of this version (FR-002); empty only for a version written before actors were recorded
  @BuiltValueField(wireName: r'responsible_actor_ids')
  BuiltList<String> get responsibleActorIds;

  /// True when grades already reference the prior version
  @BuiltValueField(wireName: r'in_use')
  bool? get inUse;

  /// Always true: version N stays readable
  @BuiltValueField(wireName: r'prior_version_retained')
  bool? get priorVersionRetained;

  ChangeAssessmentResponseDto._();

  factory ChangeAssessmentResponseDto([
    void updates(ChangeAssessmentResponseDtoBuilder b),
  ]) = _$ChangeAssessmentResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ChangeAssessmentResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ChangeAssessmentResponseDto> get serializer =>
      _$ChangeAssessmentResponseDtoSerializer();
}

class _$ChangeAssessmentResponseDtoSerializer
    implements PrimitiveSerializer<ChangeAssessmentResponseDto> {
  @override
  final Iterable<Type> types = const [
    ChangeAssessmentResponseDto,
    _$ChangeAssessmentResponseDto,
  ];

  @override
  final String wireName = r'ChangeAssessmentResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ChangeAssessmentResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'definition_id';
    yield serializers.serialize(
      object.definitionId,
      specifiedType: const FullType(String),
    );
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
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'supersedes_version';
    yield object.supersedesVersion == null
        ? null
        : serializers.serialize(
            object.supersedesVersion,
            specifiedType: const FullType.nullable(num),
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
    if (object.inUse != null) {
      yield r'in_use';
      yield serializers.serialize(
        object.inUse,
        specifiedType: const FullType(bool),
      );
    }
    if (object.priorVersionRetained != null) {
      yield r'prior_version_retained';
      yield serializers.serialize(
        object.priorVersionRetained,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    ChangeAssessmentResponseDto object, {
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
    required ChangeAssessmentResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'definition_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.definitionId = valueDes;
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
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'supersedes_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.supersedesVersion = valueDes;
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
        case r'in_use':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.inUse = valueDes;
          break;
        case r'prior_version_retained':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.priorVersionRetained = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ChangeAssessmentResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ChangeAssessmentResponseDtoBuilder();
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
