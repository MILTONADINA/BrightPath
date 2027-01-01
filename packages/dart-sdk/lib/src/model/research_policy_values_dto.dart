//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'research_policy_values_dto.g.dart';

/// ResearchPolicyValuesDto
///
/// Properties:
/// * [labels]
/// * [externalExaminerRequired]
/// * [vivaRequired]
/// * [qualifications]
/// * [capacity]
/// * [coSupervisorAllowed]
/// * [requiresProposalReview]
/// * [composition]
/// * [conflict]
/// * [continuity]
/// * [appeal]
/// * [classification]
/// * [rationale]
/// * [examinerRequirement]
/// * [durationDays]
/// * [requiredAuthorities]
/// * [awardIncludesAssessment]
@BuiltValue()
abstract class ResearchPolicyValuesDto
    implements Built<ResearchPolicyValuesDto, ResearchPolicyValuesDtoBuilder> {
  @BuiltValueField(wireName: r'labels')
  BuiltList<String>? get labels;

  @BuiltValueField(wireName: r'external_examiner_required')
  bool? get externalExaminerRequired;

  @BuiltValueField(wireName: r'viva_required')
  bool? get vivaRequired;

  @BuiltValueField(wireName: r'qualifications')
  BuiltList<String>? get qualifications;

  @BuiltValueField(wireName: r'capacity')
  num? get capacity;

  @BuiltValueField(wireName: r'co_supervisor_allowed')
  bool? get coSupervisorAllowed;

  @BuiltValueField(wireName: r'requires_proposal_review')
  bool? get requiresProposalReview;

  @BuiltValueField(wireName: r'composition')
  String? get composition;

  @BuiltValueField(wireName: r'conflict')
  String? get conflict;

  @BuiltValueField(wireName: r'continuity')
  String? get continuity;

  @BuiltValueField(wireName: r'appeal')
  String? get appeal;

  @BuiltValueField(wireName: r'classification')
  String? get classification;

  @BuiltValueField(wireName: r'rationale')
  String? get rationale;

  @BuiltValueField(wireName: r'examiner_requirement')
  String? get examinerRequirement;

  @BuiltValueField(wireName: r'duration_days')
  num? get durationDays;

  @BuiltValueField(wireName: r'required_authorities')
  BuiltList<String>? get requiredAuthorities;

  @BuiltValueField(wireName: r'award_includes_assessment')
  bool? get awardIncludesAssessment;

  ResearchPolicyValuesDto._();

  factory ResearchPolicyValuesDto(
          [void updates(ResearchPolicyValuesDtoBuilder b)]) =
      _$ResearchPolicyValuesDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ResearchPolicyValuesDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ResearchPolicyValuesDto> get serializer =>
      _$ResearchPolicyValuesDtoSerializer();
}

class _$ResearchPolicyValuesDtoSerializer
    implements PrimitiveSerializer<ResearchPolicyValuesDto> {
  @override
  final Iterable<Type> types = const [
    ResearchPolicyValuesDto,
    _$ResearchPolicyValuesDto
  ];

  @override
  final String wireName = r'ResearchPolicyValuesDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ResearchPolicyValuesDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.labels != null) {
      yield r'labels';
      yield serializers.serialize(
        object.labels,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    if (object.externalExaminerRequired != null) {
      yield r'external_examiner_required';
      yield serializers.serialize(
        object.externalExaminerRequired,
        specifiedType: const FullType(bool),
      );
    }
    if (object.vivaRequired != null) {
      yield r'viva_required';
      yield serializers.serialize(
        object.vivaRequired,
        specifiedType: const FullType(bool),
      );
    }
    if (object.qualifications != null) {
      yield r'qualifications';
      yield serializers.serialize(
        object.qualifications,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    if (object.capacity != null) {
      yield r'capacity';
      yield serializers.serialize(
        object.capacity,
        specifiedType: const FullType(num),
      );
    }
    if (object.coSupervisorAllowed != null) {
      yield r'co_supervisor_allowed';
      yield serializers.serialize(
        object.coSupervisorAllowed,
        specifiedType: const FullType(bool),
      );
    }
    if (object.requiresProposalReview != null) {
      yield r'requires_proposal_review';
      yield serializers.serialize(
        object.requiresProposalReview,
        specifiedType: const FullType(bool),
      );
    }
    if (object.composition != null) {
      yield r'composition';
      yield serializers.serialize(
        object.composition,
        specifiedType: const FullType(String),
      );
    }
    if (object.conflict != null) {
      yield r'conflict';
      yield serializers.serialize(
        object.conflict,
        specifiedType: const FullType(String),
      );
    }
    if (object.continuity != null) {
      yield r'continuity';
      yield serializers.serialize(
        object.continuity,
        specifiedType: const FullType(String),
      );
    }
    if (object.appeal != null) {
      yield r'appeal';
      yield serializers.serialize(
        object.appeal,
        specifiedType: const FullType(String),
      );
    }
    if (object.classification != null) {
      yield r'classification';
      yield serializers.serialize(
        object.classification,
        specifiedType: const FullType(String),
      );
    }
    if (object.rationale != null) {
      yield r'rationale';
      yield serializers.serialize(
        object.rationale,
        specifiedType: const FullType(String),
      );
    }
    if (object.examinerRequirement != null) {
      yield r'examiner_requirement';
      yield serializers.serialize(
        object.examinerRequirement,
        specifiedType: const FullType(String),
      );
    }
    if (object.durationDays != null) {
      yield r'duration_days';
      yield serializers.serialize(
        object.durationDays,
        specifiedType: const FullType(num),
      );
    }
    if (object.requiredAuthorities != null) {
      yield r'required_authorities';
      yield serializers.serialize(
        object.requiredAuthorities,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    if (object.awardIncludesAssessment != null) {
      yield r'award_includes_assessment';
      yield serializers.serialize(
        object.awardIncludesAssessment,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    ResearchPolicyValuesDto object, {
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
    required ResearchPolicyValuesDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'labels':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.labels.replace(valueDes);
          break;
        case r'external_examiner_required':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.externalExaminerRequired = valueDes;
          break;
        case r'viva_required':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.vivaRequired = valueDes;
          break;
        case r'qualifications':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.qualifications.replace(valueDes);
          break;
        case r'capacity':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.capacity = valueDes;
          break;
        case r'co_supervisor_allowed':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.coSupervisorAllowed = valueDes;
          break;
        case r'requires_proposal_review':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.requiresProposalReview = valueDes;
          break;
        case r'composition':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.composition = valueDes;
          break;
        case r'conflict':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.conflict = valueDes;
          break;
        case r'continuity':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.continuity = valueDes;
          break;
        case r'appeal':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.appeal = valueDes;
          break;
        case r'classification':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.classification = valueDes;
          break;
        case r'rationale':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.rationale = valueDes;
          break;
        case r'examiner_requirement':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.examinerRequirement = valueDes;
          break;
        case r'duration_days':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.durationDays = valueDes;
          break;
        case r'required_authorities':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.requiredAuthorities.replace(valueDes);
          break;
        case r'award_includes_assessment':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.awardIncludesAssessment = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ResearchPolicyValuesDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ResearchPolicyValuesDtoBuilder();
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
