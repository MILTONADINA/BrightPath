//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/lms_assignment_journey_grader_learner_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/lms_assignment_journey_grader_attempt_file_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_assignment_journey_grader_attempt_dto.g.dart';

/// LmsAssignmentJourneyGraderAttemptDto
///
/// Properties:
/// * [attemptId]
/// * [attemptNo]
/// * [versionId] - Policy version row the attempt is bound to (null for a legacy assignment)
/// * [versionNo] - Policy version number the attempt is bound to
/// * [maxScore] - Exact decimal maximum of that version
/// * [outcome]
/// * [receiptAt] - Latest authoritative server receipt instant (ISO 8601)
/// * [lateness]
/// * [files]
/// * [latestResultId] - Latest result version id
/// * [latestResultVersion] - Latest result version number (0 base when null)
/// * [learner]
@BuiltValue()
abstract class LmsAssignmentJourneyGraderAttemptDto
    implements
        Built<
          LmsAssignmentJourneyGraderAttemptDto,
          LmsAssignmentJourneyGraderAttemptDtoBuilder
        > {
  @BuiltValueField(wireName: r'attemptId')
  String get attemptId;

  @BuiltValueField(wireName: r'attemptNo')
  num get attemptNo;

  /// Policy version row the attempt is bound to (null for a legacy assignment)
  @BuiltValueField(wireName: r'versionId')
  String? get versionId;

  /// Policy version number the attempt is bound to
  @BuiltValueField(wireName: r'versionNo')
  num? get versionNo;

  /// Exact decimal maximum of that version
  @BuiltValueField(wireName: r'maxScore')
  String? get maxScore;

  @BuiltValueField(wireName: r'outcome')
  LmsAssignmentJourneyGraderAttemptDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  submitted,  withdrawn,  superseded,  corrected,  };

  /// Latest authoritative server receipt instant (ISO 8601)
  @BuiltValueField(wireName: r'receiptAt')
  String? get receiptAt;

  @BuiltValueField(wireName: r'lateness')
  LmsAssignmentJourneyGraderAttemptDtoLatenessEnum? get lateness;
  // enum latenessEnum {  ON_TIME,  LATE,  WITHIN_EXTENSION,  REVIEW_REQUIRED,  };

  @BuiltValueField(wireName: r'files')
  BuiltList<LmsAssignmentJourneyGraderAttemptFileDto> get files;

  /// Latest result version id
  @BuiltValueField(wireName: r'latestResultId')
  String? get latestResultId;

  /// Latest result version number (0 base when null)
  @BuiltValueField(wireName: r'latestResultVersion')
  num? get latestResultVersion;

  @BuiltValueField(wireName: r'learner')
  LmsAssignmentJourneyGraderLearnerDto get learner;

  LmsAssignmentJourneyGraderAttemptDto._();

  factory LmsAssignmentJourneyGraderAttemptDto([
    void updates(LmsAssignmentJourneyGraderAttemptDtoBuilder b),
  ]) = _$LmsAssignmentJourneyGraderAttemptDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsAssignmentJourneyGraderAttemptDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsAssignmentJourneyGraderAttemptDto> get serializer =>
      _$LmsAssignmentJourneyGraderAttemptDtoSerializer();
}

class _$LmsAssignmentJourneyGraderAttemptDtoSerializer
    implements PrimitiveSerializer<LmsAssignmentJourneyGraderAttemptDto> {
  @override
  final Iterable<Type> types = const [
    LmsAssignmentJourneyGraderAttemptDto,
    _$LmsAssignmentJourneyGraderAttemptDto,
  ];

  @override
  final String wireName = r'LmsAssignmentJourneyGraderAttemptDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsAssignmentJourneyGraderAttemptDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'attemptId';
    yield serializers.serialize(
      object.attemptId,
      specifiedType: const FullType(String),
    );
    yield r'attemptNo';
    yield serializers.serialize(
      object.attemptNo,
      specifiedType: const FullType(num),
    );
    yield r'versionId';
    yield object.versionId == null
        ? null
        : serializers.serialize(
            object.versionId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'versionNo';
    yield object.versionNo == null
        ? null
        : serializers.serialize(
            object.versionNo,
            specifiedType: const FullType.nullable(num),
          );
    yield r'maxScore';
    yield object.maxScore == null
        ? null
        : serializers.serialize(
            object.maxScore,
            specifiedType: const FullType.nullable(String),
          );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(
        LmsAssignmentJourneyGraderAttemptDtoOutcomeEnum,
      ),
    );
    yield r'receiptAt';
    yield object.receiptAt == null
        ? null
        : serializers.serialize(
            object.receiptAt,
            specifiedType: const FullType.nullable(String),
          );
    yield r'lateness';
    yield object.lateness == null
        ? null
        : serializers.serialize(
            object.lateness,
            specifiedType: const FullType.nullable(
              LmsAssignmentJourneyGraderAttemptDtoLatenessEnum,
            ),
          );
    yield r'files';
    yield serializers.serialize(
      object.files,
      specifiedType: const FullType(BuiltList, [
        FullType(LmsAssignmentJourneyGraderAttemptFileDto),
      ]),
    );
    yield r'latestResultId';
    yield object.latestResultId == null
        ? null
        : serializers.serialize(
            object.latestResultId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'latestResultVersion';
    yield object.latestResultVersion == null
        ? null
        : serializers.serialize(
            object.latestResultVersion,
            specifiedType: const FullType.nullable(num),
          );
    yield r'learner';
    yield serializers.serialize(
      object.learner,
      specifiedType: const FullType(LmsAssignmentJourneyGraderLearnerDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsAssignmentJourneyGraderAttemptDto object, {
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
    required LmsAssignmentJourneyGraderAttemptDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'attemptId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.attemptId = valueDes;
          break;
        case r'attemptNo':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.attemptNo = valueDes;
          break;
        case r'versionId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.versionId = valueDes;
          break;
        case r'versionNo':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.versionNo = valueDes;
          break;
        case r'maxScore':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.maxScore = valueDes;
          break;
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsAssignmentJourneyGraderAttemptDtoOutcomeEnum,
                    ),
                  )
                  as LmsAssignmentJourneyGraderAttemptDtoOutcomeEnum;
          result.outcome = valueDes;
          break;
        case r'receiptAt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.receiptAt = valueDes;
          break;
        case r'lateness':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      LmsAssignmentJourneyGraderAttemptDtoLatenessEnum,
                    ),
                  )
                  as LmsAssignmentJourneyGraderAttemptDtoLatenessEnum?;
          if (valueDes == null) continue;
          result.lateness = valueDes;
          break;
        case r'files':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(LmsAssignmentJourneyGraderAttemptFileDto),
                    ]),
                  )
                  as BuiltList<LmsAssignmentJourneyGraderAttemptFileDto>;
          result.files.replace(valueDes);
          break;
        case r'latestResultId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.latestResultId = valueDes;
          break;
        case r'latestResultVersion':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.latestResultVersion = valueDes;
          break;
        case r'learner':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsAssignmentJourneyGraderLearnerDto,
                    ),
                  )
                  as LmsAssignmentJourneyGraderLearnerDto;
          result.learner.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsAssignmentJourneyGraderAttemptDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsAssignmentJourneyGraderAttemptDtoBuilder();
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

class LmsAssignmentJourneyGraderAttemptDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'submitted')
  static const LmsAssignmentJourneyGraderAttemptDtoOutcomeEnum submitted =
      _$lmsAssignmentJourneyGraderAttemptDtoOutcomeEnum_submitted;
  @BuiltValueEnumConst(wireName: r'withdrawn')
  static const LmsAssignmentJourneyGraderAttemptDtoOutcomeEnum withdrawn =
      _$lmsAssignmentJourneyGraderAttemptDtoOutcomeEnum_withdrawn;
  @BuiltValueEnumConst(wireName: r'superseded')
  static const LmsAssignmentJourneyGraderAttemptDtoOutcomeEnum superseded =
      _$lmsAssignmentJourneyGraderAttemptDtoOutcomeEnum_superseded;
  @BuiltValueEnumConst(wireName: r'corrected')
  static const LmsAssignmentJourneyGraderAttemptDtoOutcomeEnum corrected =
      _$lmsAssignmentJourneyGraderAttemptDtoOutcomeEnum_corrected;

  static Serializer<LmsAssignmentJourneyGraderAttemptDtoOutcomeEnum>
  get serializer => _$lmsAssignmentJourneyGraderAttemptDtoOutcomeEnumSerializer;

  const LmsAssignmentJourneyGraderAttemptDtoOutcomeEnum._(String name)
    : super(name);

  static BuiltSet<LmsAssignmentJourneyGraderAttemptDtoOutcomeEnum> get values =>
      _$lmsAssignmentJourneyGraderAttemptDtoOutcomeEnumValues;
  static LmsAssignmentJourneyGraderAttemptDtoOutcomeEnum valueOf(String name) =>
      _$lmsAssignmentJourneyGraderAttemptDtoOutcomeEnumValueOf(name);
}

class LmsAssignmentJourneyGraderAttemptDtoLatenessEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ON_TIME')
  static const LmsAssignmentJourneyGraderAttemptDtoLatenessEnum ON_TIME =
      _$lmsAssignmentJourneyGraderAttemptDtoLatenessEnum_ON_TIME;
  @BuiltValueEnumConst(wireName: r'LATE')
  static const LmsAssignmentJourneyGraderAttemptDtoLatenessEnum LATE =
      _$lmsAssignmentJourneyGraderAttemptDtoLatenessEnum_LATE;
  @BuiltValueEnumConst(wireName: r'WITHIN_EXTENSION')
  static const LmsAssignmentJourneyGraderAttemptDtoLatenessEnum
  WITHIN_EXTENSION =
      _$lmsAssignmentJourneyGraderAttemptDtoLatenessEnum_WITHIN_EXTENSION;
  @BuiltValueEnumConst(wireName: r'REVIEW_REQUIRED')
  static const LmsAssignmentJourneyGraderAttemptDtoLatenessEnum
  REVIEW_REQUIRED =
      _$lmsAssignmentJourneyGraderAttemptDtoLatenessEnum_REVIEW_REQUIRED;

  static Serializer<LmsAssignmentJourneyGraderAttemptDtoLatenessEnum>
  get serializer =>
      _$lmsAssignmentJourneyGraderAttemptDtoLatenessEnumSerializer;

  const LmsAssignmentJourneyGraderAttemptDtoLatenessEnum._(String name)
    : super(name);

  static BuiltSet<LmsAssignmentJourneyGraderAttemptDtoLatenessEnum>
  get values => _$lmsAssignmentJourneyGraderAttemptDtoLatenessEnumValues;
  static LmsAssignmentJourneyGraderAttemptDtoLatenessEnum valueOf(
    String name,
  ) => _$lmsAssignmentJourneyGraderAttemptDtoLatenessEnumValueOf(name);
}
