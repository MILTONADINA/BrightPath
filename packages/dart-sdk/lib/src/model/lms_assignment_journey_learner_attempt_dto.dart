//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/lms_assignment_journey_grader_attempt_file_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_assignment_journey_learner_attempt_dto.g.dart';

/// LmsAssignmentJourneyLearnerAttemptDto
///
/// Properties:
/// * [attemptId]
/// * [attemptNo]
/// * [state]
/// * [submitted]
/// * [lateness]
/// * [receiptAt]
/// * [files]
@BuiltValue()
abstract class LmsAssignmentJourneyLearnerAttemptDto
    implements
        Built<
          LmsAssignmentJourneyLearnerAttemptDto,
          LmsAssignmentJourneyLearnerAttemptDtoBuilder
        > {
  @BuiltValueField(wireName: r'attemptId')
  String get attemptId;

  @BuiltValueField(wireName: r'attemptNo')
  int get attemptNo;

  @BuiltValueField(wireName: r'state')
  LmsAssignmentJourneyLearnerAttemptDtoStateEnum get state;
  // enum stateEnum {  draft,  submitted,  withdrawn,  superseded,  corrected,  };

  @BuiltValueField(wireName: r'submitted')
  bool get submitted;

  @BuiltValueField(wireName: r'lateness')
  LmsAssignmentJourneyLearnerAttemptDtoLatenessEnum? get lateness;
  // enum latenessEnum {  ON_TIME,  LATE,  WITHIN_EXTENSION,  REVIEW_REQUIRED,  };

  @BuiltValueField(wireName: r'receiptAt')
  DateTime? get receiptAt;

  @BuiltValueField(wireName: r'files')
  BuiltList<LmsAssignmentJourneyGraderAttemptFileDto> get files;

  LmsAssignmentJourneyLearnerAttemptDto._();

  factory LmsAssignmentJourneyLearnerAttemptDto([
    void updates(LmsAssignmentJourneyLearnerAttemptDtoBuilder b),
  ]) = _$LmsAssignmentJourneyLearnerAttemptDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsAssignmentJourneyLearnerAttemptDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsAssignmentJourneyLearnerAttemptDto> get serializer =>
      _$LmsAssignmentJourneyLearnerAttemptDtoSerializer();
}

class _$LmsAssignmentJourneyLearnerAttemptDtoSerializer
    implements PrimitiveSerializer<LmsAssignmentJourneyLearnerAttemptDto> {
  @override
  final Iterable<Type> types = const [
    LmsAssignmentJourneyLearnerAttemptDto,
    _$LmsAssignmentJourneyLearnerAttemptDto,
  ];

  @override
  final String wireName = r'LmsAssignmentJourneyLearnerAttemptDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsAssignmentJourneyLearnerAttemptDto object, {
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
      specifiedType: const FullType(int),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        LmsAssignmentJourneyLearnerAttemptDtoStateEnum,
      ),
    );
    yield r'submitted';
    yield serializers.serialize(
      object.submitted,
      specifiedType: const FullType(bool),
    );
    yield r'lateness';
    yield object.lateness == null
        ? null
        : serializers.serialize(
            object.lateness,
            specifiedType: const FullType.nullable(
              LmsAssignmentJourneyLearnerAttemptDtoLatenessEnum,
            ),
          );
    yield r'receiptAt';
    yield object.receiptAt == null
        ? null
        : serializers.serialize(
            object.receiptAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'files';
    yield serializers.serialize(
      object.files,
      specifiedType: const FullType(BuiltList, [
        FullType(LmsAssignmentJourneyGraderAttemptFileDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsAssignmentJourneyLearnerAttemptDto object, {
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
    required LmsAssignmentJourneyLearnerAttemptDtoBuilder result,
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
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.attemptNo = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsAssignmentJourneyLearnerAttemptDtoStateEnum,
                    ),
                  )
                  as LmsAssignmentJourneyLearnerAttemptDtoStateEnum;
          result.state = valueDes;
          break;
        case r'submitted':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.submitted = valueDes;
          break;
        case r'lateness':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      LmsAssignmentJourneyLearnerAttemptDtoLatenessEnum,
                    ),
                  )
                  as LmsAssignmentJourneyLearnerAttemptDtoLatenessEnum?;
          if (valueDes == null) continue;
          result.lateness = valueDes;
          break;
        case r'receiptAt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.receiptAt = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsAssignmentJourneyLearnerAttemptDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsAssignmentJourneyLearnerAttemptDtoBuilder();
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

class LmsAssignmentJourneyLearnerAttemptDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'draft')
  static const LmsAssignmentJourneyLearnerAttemptDtoStateEnum draft =
      _$lmsAssignmentJourneyLearnerAttemptDtoStateEnum_draft;
  @BuiltValueEnumConst(wireName: r'submitted')
  static const LmsAssignmentJourneyLearnerAttemptDtoStateEnum submitted =
      _$lmsAssignmentJourneyLearnerAttemptDtoStateEnum_submitted;
  @BuiltValueEnumConst(wireName: r'withdrawn')
  static const LmsAssignmentJourneyLearnerAttemptDtoStateEnum withdrawn =
      _$lmsAssignmentJourneyLearnerAttemptDtoStateEnum_withdrawn;
  @BuiltValueEnumConst(wireName: r'superseded')
  static const LmsAssignmentJourneyLearnerAttemptDtoStateEnum superseded =
      _$lmsAssignmentJourneyLearnerAttemptDtoStateEnum_superseded;
  @BuiltValueEnumConst(wireName: r'corrected')
  static const LmsAssignmentJourneyLearnerAttemptDtoStateEnum corrected =
      _$lmsAssignmentJourneyLearnerAttemptDtoStateEnum_corrected;

  static Serializer<LmsAssignmentJourneyLearnerAttemptDtoStateEnum>
  get serializer => _$lmsAssignmentJourneyLearnerAttemptDtoStateEnumSerializer;

  const LmsAssignmentJourneyLearnerAttemptDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<LmsAssignmentJourneyLearnerAttemptDtoStateEnum> get values =>
      _$lmsAssignmentJourneyLearnerAttemptDtoStateEnumValues;
  static LmsAssignmentJourneyLearnerAttemptDtoStateEnum valueOf(String name) =>
      _$lmsAssignmentJourneyLearnerAttemptDtoStateEnumValueOf(name);
}

class LmsAssignmentJourneyLearnerAttemptDtoLatenessEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ON_TIME')
  static const LmsAssignmentJourneyLearnerAttemptDtoLatenessEnum ON_TIME =
      _$lmsAssignmentJourneyLearnerAttemptDtoLatenessEnum_ON_TIME;
  @BuiltValueEnumConst(wireName: r'LATE')
  static const LmsAssignmentJourneyLearnerAttemptDtoLatenessEnum LATE =
      _$lmsAssignmentJourneyLearnerAttemptDtoLatenessEnum_LATE;
  @BuiltValueEnumConst(wireName: r'WITHIN_EXTENSION')
  static const LmsAssignmentJourneyLearnerAttemptDtoLatenessEnum
  WITHIN_EXTENSION =
      _$lmsAssignmentJourneyLearnerAttemptDtoLatenessEnum_WITHIN_EXTENSION;
  @BuiltValueEnumConst(wireName: r'REVIEW_REQUIRED')
  static const LmsAssignmentJourneyLearnerAttemptDtoLatenessEnum
  REVIEW_REQUIRED =
      _$lmsAssignmentJourneyLearnerAttemptDtoLatenessEnum_REVIEW_REQUIRED;

  static Serializer<LmsAssignmentJourneyLearnerAttemptDtoLatenessEnum>
  get serializer =>
      _$lmsAssignmentJourneyLearnerAttemptDtoLatenessEnumSerializer;

  const LmsAssignmentJourneyLearnerAttemptDtoLatenessEnum._(String name)
    : super(name);

  static BuiltSet<LmsAssignmentJourneyLearnerAttemptDtoLatenessEnum>
  get values => _$lmsAssignmentJourneyLearnerAttemptDtoLatenessEnumValues;
  static LmsAssignmentJourneyLearnerAttemptDtoLatenessEnum valueOf(
    String name,
  ) => _$lmsAssignmentJourneyLearnerAttemptDtoLatenessEnumValueOf(name);
}
