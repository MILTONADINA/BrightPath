//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_research_review_dto.g.dart';

/// CreateResearchReviewDto
///
/// Properties:
/// * [intentId] - Idempotency key for this panel decision
/// * [examinedVersion] - Proposal version the panel examined
/// * [decision] - Panel decision on the examined version
/// * [reasons] - Reasons. Required for every decision other than approve; each reason is shown to the audiences named in feedback_audiences.
/// * [feedbackAudiences] - Audiences that may receive the reasons (none by default)
/// * [internalNotes] - Internal notes. Never released by any read path; stored for the panel only.
/// * [declaredConflictPersonIds] - Person ids the panel member declares as a relationship to the student or supervisor (recusal basis)
@BuiltValue()
abstract class CreateResearchReviewDto
    implements Built<CreateResearchReviewDto, CreateResearchReviewDtoBuilder> {
  /// Idempotency key for this panel decision
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Proposal version the panel examined
  @BuiltValueField(wireName: r'examined_version')
  num get examinedVersion;

  /// Panel decision on the examined version
  @BuiltValueField(wireName: r'decision')
  CreateResearchReviewDtoDecisionEnum get decision;
  // enum decisionEnum {  approve,  require_revision,  reject,  refer_for_ethics,  };

  /// Reasons. Required for every decision other than approve; each reason is shown to the audiences named in feedback_audiences.
  @BuiltValueField(wireName: r'reasons')
  BuiltList<String>? get reasons;

  /// Audiences that may receive the reasons (none by default)
  @BuiltValueField(wireName: r'feedback_audiences')
  BuiltList<CreateResearchReviewDtoFeedbackAudiencesEnum>?
  get feedbackAudiences;
  // enum feedbackAudiencesEnum {  supervisor_assigned,  registrar_scope,  };

  /// Internal notes. Never released by any read path; stored for the panel only.
  @BuiltValueField(wireName: r'internal_notes')
  String? get internalNotes;

  /// Person ids the panel member declares as a relationship to the student or supervisor (recusal basis)
  @BuiltValueField(wireName: r'declared_conflict_person_ids')
  BuiltList<String>? get declaredConflictPersonIds;

  CreateResearchReviewDto._();

  factory CreateResearchReviewDto([
    void updates(CreateResearchReviewDtoBuilder b),
  ]) = _$CreateResearchReviewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateResearchReviewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateResearchReviewDto> get serializer =>
      _$CreateResearchReviewDtoSerializer();
}

class _$CreateResearchReviewDtoSerializer
    implements PrimitiveSerializer<CreateResearchReviewDto> {
  @override
  final Iterable<Type> types = const [
    CreateResearchReviewDto,
    _$CreateResearchReviewDto,
  ];

  @override
  final String wireName = r'CreateResearchReviewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateResearchReviewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'examined_version';
    yield serializers.serialize(
      object.examinedVersion,
      specifiedType: const FullType(num),
    );
    yield r'decision';
    yield serializers.serialize(
      object.decision,
      specifiedType: const FullType(CreateResearchReviewDtoDecisionEnum),
    );
    if (object.reasons != null) {
      yield r'reasons';
      yield serializers.serialize(
        object.reasons,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    if (object.feedbackAudiences != null) {
      yield r'feedback_audiences';
      yield serializers.serialize(
        object.feedbackAudiences,
        specifiedType: const FullType(BuiltList, [
          FullType(CreateResearchReviewDtoFeedbackAudiencesEnum),
        ]),
      );
    }
    if (object.internalNotes != null) {
      yield r'internal_notes';
      yield serializers.serialize(
        object.internalNotes,
        specifiedType: const FullType(String),
      );
    }
    if (object.declaredConflictPersonIds != null) {
      yield r'declared_conflict_person_ids';
      yield serializers.serialize(
        object.declaredConflictPersonIds,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateResearchReviewDto object, {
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
    required CreateResearchReviewDtoBuilder result,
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
        case r'examined_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.examinedVersion = valueDes;
          break;
        case r'decision':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateResearchReviewDtoDecisionEnum,
                    ),
                  )
                  as CreateResearchReviewDtoDecisionEnum;
          result.decision = valueDes;
          break;
        case r'reasons':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.reasons.replace(valueDes);
          break;
        case r'feedback_audiences':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(CreateResearchReviewDtoFeedbackAudiencesEnum),
                    ]),
                  )
                  as BuiltList<CreateResearchReviewDtoFeedbackAudiencesEnum>;
          result.feedbackAudiences.replace(valueDes);
          break;
        case r'internal_notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.internalNotes = valueDes;
          break;
        case r'declared_conflict_person_ids':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.declaredConflictPersonIds.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateResearchReviewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateResearchReviewDtoBuilder();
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

class CreateResearchReviewDtoDecisionEnum extends EnumClass {
  /// Panel decision on the examined version
  @BuiltValueEnumConst(wireName: r'approve')
  static const CreateResearchReviewDtoDecisionEnum approve =
      _$createResearchReviewDtoDecisionEnum_approve;

  /// Panel decision on the examined version
  @BuiltValueEnumConst(wireName: r'require_revision')
  static const CreateResearchReviewDtoDecisionEnum requireRevision =
      _$createResearchReviewDtoDecisionEnum_requireRevision;

  /// Panel decision on the examined version
  @BuiltValueEnumConst(wireName: r'reject')
  static const CreateResearchReviewDtoDecisionEnum reject =
      _$createResearchReviewDtoDecisionEnum_reject;

  /// Panel decision on the examined version
  @BuiltValueEnumConst(wireName: r'refer_for_ethics')
  static const CreateResearchReviewDtoDecisionEnum referForEthics =
      _$createResearchReviewDtoDecisionEnum_referForEthics;

  static Serializer<CreateResearchReviewDtoDecisionEnum> get serializer =>
      _$createResearchReviewDtoDecisionEnumSerializer;

  const CreateResearchReviewDtoDecisionEnum._(String name) : super(name);

  static BuiltSet<CreateResearchReviewDtoDecisionEnum> get values =>
      _$createResearchReviewDtoDecisionEnumValues;
  static CreateResearchReviewDtoDecisionEnum valueOf(String name) =>
      _$createResearchReviewDtoDecisionEnumValueOf(name);
}

class CreateResearchReviewDtoFeedbackAudiencesEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'supervisor_assigned')
  static const CreateResearchReviewDtoFeedbackAudiencesEnum supervisorAssigned =
      _$createResearchReviewDtoFeedbackAudiencesEnum_supervisorAssigned;
  @BuiltValueEnumConst(wireName: r'registrar_scope')
  static const CreateResearchReviewDtoFeedbackAudiencesEnum registrarScope =
      _$createResearchReviewDtoFeedbackAudiencesEnum_registrarScope;

  static Serializer<CreateResearchReviewDtoFeedbackAudiencesEnum>
  get serializer => _$createResearchReviewDtoFeedbackAudiencesEnumSerializer;

  const CreateResearchReviewDtoFeedbackAudiencesEnum._(String name)
    : super(name);

  static BuiltSet<CreateResearchReviewDtoFeedbackAudiencesEnum> get values =>
      _$createResearchReviewDtoFeedbackAudiencesEnumValues;
  static CreateResearchReviewDtoFeedbackAudiencesEnum valueOf(String name) =>
      _$createResearchReviewDtoFeedbackAudiencesEnumValueOf(name);
}
