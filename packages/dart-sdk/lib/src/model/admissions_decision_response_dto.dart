//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/admissions_decision_candidate_warning_dto.dart';
import 'package:brightpath_api/src/model/admissions_decision_score_evidence_view_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'admissions_decision_response_dto.g.dart';

/// AdmissionsDecisionResponseDto
///
/// Properties:
/// * [id]
/// * [applicationId]
/// * [outcome]
/// * [reasons]
/// * [decisionVersion]
/// * [noticeState]
/// * [intentId]
/// * [createdAt]
/// * [scoreEvidence]
/// * [candidateWarning]
@BuiltValue()
abstract class AdmissionsDecisionResponseDto
    implements
        Built<
          AdmissionsDecisionResponseDto,
          AdmissionsDecisionResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'application_id')
  String get applicationId;

  @BuiltValueField(wireName: r'outcome')
  AdmissionsDecisionResponseDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  ADMIT,  REJECT,  };

  @BuiltValueField(wireName: r'reasons')
  BuiltList<String> get reasons;

  @BuiltValueField(wireName: r'decision_version')
  num get decisionVersion;

  @BuiltValueField(wireName: r'notice_state')
  AdmissionsDecisionResponseDtoNoticeStateEnum get noticeState;
  // enum noticeStateEnum {  PENDING,  DELIVERED,  FAILED,  };

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'score_evidence')
  AdmissionsDecisionScoreEvidenceViewDto? get scoreEvidence;

  @BuiltValueField(wireName: r'candidate_warning')
  AdmissionsDecisionCandidateWarningDto get candidateWarning;

  AdmissionsDecisionResponseDto._();

  factory AdmissionsDecisionResponseDto([
    void updates(AdmissionsDecisionResponseDtoBuilder b),
  ]) = _$AdmissionsDecisionResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AdmissionsDecisionResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AdmissionsDecisionResponseDto> get serializer =>
      _$AdmissionsDecisionResponseDtoSerializer();
}

class _$AdmissionsDecisionResponseDtoSerializer
    implements PrimitiveSerializer<AdmissionsDecisionResponseDto> {
  @override
  final Iterable<Type> types = const [
    AdmissionsDecisionResponseDto,
    _$AdmissionsDecisionResponseDto,
  ];

  @override
  final String wireName = r'AdmissionsDecisionResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AdmissionsDecisionResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'application_id';
    yield serializers.serialize(
      object.applicationId,
      specifiedType: const FullType(String),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(AdmissionsDecisionResponseDtoOutcomeEnum),
    );
    yield r'reasons';
    yield serializers.serialize(
      object.reasons,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'decision_version';
    yield serializers.serialize(
      object.decisionVersion,
      specifiedType: const FullType(num),
    );
    yield r'notice_state';
    yield serializers.serialize(
      object.noticeState,
      specifiedType: const FullType(
        AdmissionsDecisionResponseDtoNoticeStateEnum,
      ),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'score_evidence';
    yield object.scoreEvidence == null
        ? null
        : serializers.serialize(
            object.scoreEvidence,
            specifiedType: const FullType.nullable(
              AdmissionsDecisionScoreEvidenceViewDto,
            ),
          );
    yield r'candidate_warning';
    yield serializers.serialize(
      object.candidateWarning,
      specifiedType: const FullType(AdmissionsDecisionCandidateWarningDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AdmissionsDecisionResponseDto object, {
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
    required AdmissionsDecisionResponseDtoBuilder result,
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
        case r'application_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.applicationId = valueDes;
          break;
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AdmissionsDecisionResponseDtoOutcomeEnum,
                    ),
                  )
                  as AdmissionsDecisionResponseDtoOutcomeEnum;
          result.outcome = valueDes;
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
        case r'decision_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.decisionVersion = valueDes;
          break;
        case r'notice_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AdmissionsDecisionResponseDtoNoticeStateEnum,
                    ),
                  )
                  as AdmissionsDecisionResponseDtoNoticeStateEnum;
          result.noticeState = valueDes;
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
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        case r'score_evidence':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      AdmissionsDecisionScoreEvidenceViewDto,
                    ),
                  )
                  as AdmissionsDecisionScoreEvidenceViewDto?;
          if (valueDes == null) continue;
          result.scoreEvidence.replace(valueDes);
          break;
        case r'candidate_warning':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AdmissionsDecisionCandidateWarningDto,
                    ),
                  )
                  as AdmissionsDecisionCandidateWarningDto;
          result.candidateWarning.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AdmissionsDecisionResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AdmissionsDecisionResponseDtoBuilder();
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

class AdmissionsDecisionResponseDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ADMIT')
  static const AdmissionsDecisionResponseDtoOutcomeEnum ADMIT =
      _$admissionsDecisionResponseDtoOutcomeEnum_ADMIT;
  @BuiltValueEnumConst(wireName: r'REJECT')
  static const AdmissionsDecisionResponseDtoOutcomeEnum REJECT =
      _$admissionsDecisionResponseDtoOutcomeEnum_REJECT;

  static Serializer<AdmissionsDecisionResponseDtoOutcomeEnum> get serializer =>
      _$admissionsDecisionResponseDtoOutcomeEnumSerializer;

  const AdmissionsDecisionResponseDtoOutcomeEnum._(String name) : super(name);

  static BuiltSet<AdmissionsDecisionResponseDtoOutcomeEnum> get values =>
      _$admissionsDecisionResponseDtoOutcomeEnumValues;
  static AdmissionsDecisionResponseDtoOutcomeEnum valueOf(String name) =>
      _$admissionsDecisionResponseDtoOutcomeEnumValueOf(name);
}

class AdmissionsDecisionResponseDtoNoticeStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PENDING')
  static const AdmissionsDecisionResponseDtoNoticeStateEnum PENDING =
      _$admissionsDecisionResponseDtoNoticeStateEnum_PENDING;
  @BuiltValueEnumConst(wireName: r'DELIVERED')
  static const AdmissionsDecisionResponseDtoNoticeStateEnum DELIVERED =
      _$admissionsDecisionResponseDtoNoticeStateEnum_DELIVERED;
  @BuiltValueEnumConst(wireName: r'FAILED')
  static const AdmissionsDecisionResponseDtoNoticeStateEnum FAILED =
      _$admissionsDecisionResponseDtoNoticeStateEnum_FAILED;

  static Serializer<AdmissionsDecisionResponseDtoNoticeStateEnum>
  get serializer => _$admissionsDecisionResponseDtoNoticeStateEnumSerializer;

  const AdmissionsDecisionResponseDtoNoticeStateEnum._(String name)
    : super(name);

  static BuiltSet<AdmissionsDecisionResponseDtoNoticeStateEnum> get values =>
      _$admissionsDecisionResponseDtoNoticeStateEnumValues;
  static AdmissionsDecisionResponseDtoNoticeStateEnum valueOf(String name) =>
      _$admissionsDecisionResponseDtoNoticeStateEnumValueOf(name);
}
