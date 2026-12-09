//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'learner_membership_transfer_admit_result_dto.g.dart';

/// LearnerMembershipTransferAdmitResultDto
///
/// Properties:
/// * [id]
/// * [direction]
/// * [state]
/// * [completed] - True only in state completed; never for a pending, refused or failed saga
/// * [failedStage] - The refused or failed stage, if any
/// * [nextStages] - Stages that may be recorded next
/// * [destinationAccess] - This feature never grants destination learner access
/// * [learnerId] - Local learner (transfer-out only)
/// * [counterpartRef]
/// * [createdAt]
/// * [transferInRecordId]
/// * [reconciliationState] - conflict: a possible duplicate of a local learner opened a reconciliation case (never a merge)
@BuiltValue()
abstract class LearnerMembershipTransferAdmitResultDto
    implements
        Built<
          LearnerMembershipTransferAdmitResultDto,
          LearnerMembershipTransferAdmitResultDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'direction')
  LearnerMembershipTransferAdmitResultDtoDirectionEnum get direction;
  // enum directionEnum {  out,  in,  };

  @BuiltValueField(wireName: r'state')
  LearnerMembershipTransferAdmitResultDtoStateEnum get state;
  // enum stateEnum {  requested,  source_approved,  source_refused,  staged,  reconciliation_open,  destination_accepted,  destination_rejected,  packet_issued,  handed_over,  source_closed,  destination_failed,  completed,  compensated,  };

  /// True only in state completed; never for a pending, refused or failed saga
  @BuiltValueField(wireName: r'completed')
  bool get completed;

  /// The refused or failed stage, if any
  @BuiltValueField(wireName: r'failed_stage')
  LearnerMembershipTransferAdmitResultDtoFailedStageEnum? get failedStage;
  // enum failedStageEnum {  request,  source_decision,  admit,  destination_decision,  export,  handover,  source_closure,  destination_enrolment,  compensation,  };

  /// Stages that may be recorded next
  @BuiltValueField(wireName: r'next_stages')
  BuiltList<LearnerMembershipTransferAdmitResultDtoNextStagesEnum>
  get nextStages;
  // enum nextStagesEnum {  request,  source_decision,  admit,  destination_decision,  export,  handover,  source_closure,  destination_enrolment,  compensation,  };

  /// This feature never grants destination learner access
  @BuiltValueField(wireName: r'destination_access')
  LearnerMembershipTransferAdmitResultDtoDestinationAccessEnum
  get destinationAccess;
  // enum destinationAccessEnum {  none,  };

  /// Local learner (transfer-out only)
  @BuiltValueField(wireName: r'learner_id')
  String? get learnerId;

  @BuiltValueField(wireName: r'counterpart_ref')
  String get counterpartRef;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'transfer_in_record_id')
  String? get transferInRecordId;

  /// conflict: a possible duplicate of a local learner opened a reconciliation case (never a merge)
  @BuiltValueField(wireName: r'reconciliation_state')
  LearnerMembershipTransferAdmitResultDtoReconciliationStateEnum?
  get reconciliationState;
  // enum reconciliationStateEnum {  staged,  conflict,  };

  LearnerMembershipTransferAdmitResultDto._();

  factory LearnerMembershipTransferAdmitResultDto([
    void updates(LearnerMembershipTransferAdmitResultDtoBuilder b),
  ]) = _$LearnerMembershipTransferAdmitResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LearnerMembershipTransferAdmitResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LearnerMembershipTransferAdmitResultDto> get serializer =>
      _$LearnerMembershipTransferAdmitResultDtoSerializer();
}

class _$LearnerMembershipTransferAdmitResultDtoSerializer
    implements PrimitiveSerializer<LearnerMembershipTransferAdmitResultDto> {
  @override
  final Iterable<Type> types = const [
    LearnerMembershipTransferAdmitResultDto,
    _$LearnerMembershipTransferAdmitResultDto,
  ];

  @override
  final String wireName = r'LearnerMembershipTransferAdmitResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LearnerMembershipTransferAdmitResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'direction';
    yield serializers.serialize(
      object.direction,
      specifiedType: const FullType(
        LearnerMembershipTransferAdmitResultDtoDirectionEnum,
      ),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        LearnerMembershipTransferAdmitResultDtoStateEnum,
      ),
    );
    yield r'completed';
    yield serializers.serialize(
      object.completed,
      specifiedType: const FullType(bool),
    );
    yield r'failed_stage';
    yield object.failedStage == null
        ? null
        : serializers.serialize(
            object.failedStage,
            specifiedType: const FullType.nullable(
              LearnerMembershipTransferAdmitResultDtoFailedStageEnum,
            ),
          );
    yield r'next_stages';
    yield serializers.serialize(
      object.nextStages,
      specifiedType: const FullType(BuiltList, [
        FullType(LearnerMembershipTransferAdmitResultDtoNextStagesEnum),
      ]),
    );
    yield r'destination_access';
    yield serializers.serialize(
      object.destinationAccess,
      specifiedType: const FullType(
        LearnerMembershipTransferAdmitResultDtoDestinationAccessEnum,
      ),
    );
    yield r'learner_id';
    yield object.learnerId == null
        ? null
        : serializers.serialize(
            object.learnerId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'counterpart_ref';
    yield serializers.serialize(
      object.counterpartRef,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'transfer_in_record_id';
    yield object.transferInRecordId == null
        ? null
        : serializers.serialize(
            object.transferInRecordId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'reconciliation_state';
    yield object.reconciliationState == null
        ? null
        : serializers.serialize(
            object.reconciliationState,
            specifiedType: const FullType.nullable(
              LearnerMembershipTransferAdmitResultDtoReconciliationStateEnum,
            ),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    LearnerMembershipTransferAdmitResultDto object, {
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
    required LearnerMembershipTransferAdmitResultDtoBuilder result,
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
        case r'direction':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LearnerMembershipTransferAdmitResultDtoDirectionEnum,
                    ),
                  )
                  as LearnerMembershipTransferAdmitResultDtoDirectionEnum;
          result.direction = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LearnerMembershipTransferAdmitResultDtoStateEnum,
                    ),
                  )
                  as LearnerMembershipTransferAdmitResultDtoStateEnum;
          result.state = valueDes;
          break;
        case r'completed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.completed = valueDes;
          break;
        case r'failed_stage':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      LearnerMembershipTransferAdmitResultDtoFailedStageEnum,
                    ),
                  )
                  as LearnerMembershipTransferAdmitResultDtoFailedStageEnum?;
          if (valueDes == null) continue;
          result.failedStage = valueDes;
          break;
        case r'next_stages':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(
                        LearnerMembershipTransferAdmitResultDtoNextStagesEnum,
                      ),
                    ]),
                  )
                  as BuiltList<
                    LearnerMembershipTransferAdmitResultDtoNextStagesEnum
                  >;
          result.nextStages.replace(valueDes);
          break;
        case r'destination_access':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LearnerMembershipTransferAdmitResultDtoDestinationAccessEnum,
                    ),
                  )
                  as LearnerMembershipTransferAdmitResultDtoDestinationAccessEnum;
          result.destinationAccess = valueDes;
          break;
        case r'learner_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.learnerId = valueDes;
          break;
        case r'counterpart_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.counterpartRef = valueDes;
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
        case r'transfer_in_record_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.transferInRecordId = valueDes;
          break;
        case r'reconciliation_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      LearnerMembershipTransferAdmitResultDtoReconciliationStateEnum,
                    ),
                  )
                  as LearnerMembershipTransferAdmitResultDtoReconciliationStateEnum?;
          if (valueDes == null) continue;
          result.reconciliationState = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LearnerMembershipTransferAdmitResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LearnerMembershipTransferAdmitResultDtoBuilder();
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

class LearnerMembershipTransferAdmitResultDtoDirectionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'out')
  static const LearnerMembershipTransferAdmitResultDtoDirectionEnum out_ =
      _$learnerMembershipTransferAdmitResultDtoDirectionEnum_out_;
  @BuiltValueEnumConst(wireName: r'in')
  static const LearnerMembershipTransferAdmitResultDtoDirectionEnum in_ =
      _$learnerMembershipTransferAdmitResultDtoDirectionEnum_in_;

  static Serializer<LearnerMembershipTransferAdmitResultDtoDirectionEnum>
  get serializer =>
      _$learnerMembershipTransferAdmitResultDtoDirectionEnumSerializer;

  const LearnerMembershipTransferAdmitResultDtoDirectionEnum._(String name)
    : super(name);

  static BuiltSet<LearnerMembershipTransferAdmitResultDtoDirectionEnum>
  get values => _$learnerMembershipTransferAdmitResultDtoDirectionEnumValues;
  static LearnerMembershipTransferAdmitResultDtoDirectionEnum valueOf(
    String name,
  ) => _$learnerMembershipTransferAdmitResultDtoDirectionEnumValueOf(name);
}

class LearnerMembershipTransferAdmitResultDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'requested')
  static const LearnerMembershipTransferAdmitResultDtoStateEnum requested =
      _$learnerMembershipTransferAdmitResultDtoStateEnum_requested;
  @BuiltValueEnumConst(wireName: r'source_approved')
  static const LearnerMembershipTransferAdmitResultDtoStateEnum sourceApproved =
      _$learnerMembershipTransferAdmitResultDtoStateEnum_sourceApproved;
  @BuiltValueEnumConst(wireName: r'source_refused')
  static const LearnerMembershipTransferAdmitResultDtoStateEnum sourceRefused =
      _$learnerMembershipTransferAdmitResultDtoStateEnum_sourceRefused;
  @BuiltValueEnumConst(wireName: r'staged')
  static const LearnerMembershipTransferAdmitResultDtoStateEnum staged =
      _$learnerMembershipTransferAdmitResultDtoStateEnum_staged;
  @BuiltValueEnumConst(wireName: r'reconciliation_open')
  static const LearnerMembershipTransferAdmitResultDtoStateEnum
  reconciliationOpen =
      _$learnerMembershipTransferAdmitResultDtoStateEnum_reconciliationOpen;
  @BuiltValueEnumConst(wireName: r'destination_accepted')
  static const LearnerMembershipTransferAdmitResultDtoStateEnum
  destinationAccepted =
      _$learnerMembershipTransferAdmitResultDtoStateEnum_destinationAccepted;
  @BuiltValueEnumConst(wireName: r'destination_rejected')
  static const LearnerMembershipTransferAdmitResultDtoStateEnum
  destinationRejected =
      _$learnerMembershipTransferAdmitResultDtoStateEnum_destinationRejected;
  @BuiltValueEnumConst(wireName: r'packet_issued')
  static const LearnerMembershipTransferAdmitResultDtoStateEnum packetIssued =
      _$learnerMembershipTransferAdmitResultDtoStateEnum_packetIssued;
  @BuiltValueEnumConst(wireName: r'handed_over')
  static const LearnerMembershipTransferAdmitResultDtoStateEnum handedOver =
      _$learnerMembershipTransferAdmitResultDtoStateEnum_handedOver;
  @BuiltValueEnumConst(wireName: r'source_closed')
  static const LearnerMembershipTransferAdmitResultDtoStateEnum sourceClosed =
      _$learnerMembershipTransferAdmitResultDtoStateEnum_sourceClosed;
  @BuiltValueEnumConst(wireName: r'destination_failed')
  static const LearnerMembershipTransferAdmitResultDtoStateEnum
  destinationFailed =
      _$learnerMembershipTransferAdmitResultDtoStateEnum_destinationFailed;
  @BuiltValueEnumConst(wireName: r'completed')
  static const LearnerMembershipTransferAdmitResultDtoStateEnum completed =
      _$learnerMembershipTransferAdmitResultDtoStateEnum_completed;
  @BuiltValueEnumConst(wireName: r'compensated')
  static const LearnerMembershipTransferAdmitResultDtoStateEnum compensated =
      _$learnerMembershipTransferAdmitResultDtoStateEnum_compensated;

  static Serializer<LearnerMembershipTransferAdmitResultDtoStateEnum>
  get serializer =>
      _$learnerMembershipTransferAdmitResultDtoStateEnumSerializer;

  const LearnerMembershipTransferAdmitResultDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<LearnerMembershipTransferAdmitResultDtoStateEnum>
  get values => _$learnerMembershipTransferAdmitResultDtoStateEnumValues;
  static LearnerMembershipTransferAdmitResultDtoStateEnum valueOf(
    String name,
  ) => _$learnerMembershipTransferAdmitResultDtoStateEnumValueOf(name);
}

class LearnerMembershipTransferAdmitResultDtoFailedStageEnum extends EnumClass {
  /// The refused or failed stage, if any
  @BuiltValueEnumConst(wireName: r'request')
  static const LearnerMembershipTransferAdmitResultDtoFailedStageEnum request =
      _$learnerMembershipTransferAdmitResultDtoFailedStageEnum_request;

  /// The refused or failed stage, if any
  @BuiltValueEnumConst(wireName: r'source_decision')
  static const LearnerMembershipTransferAdmitResultDtoFailedStageEnum
  sourceDecision =
      _$learnerMembershipTransferAdmitResultDtoFailedStageEnum_sourceDecision;

  /// The refused or failed stage, if any
  @BuiltValueEnumConst(wireName: r'admit')
  static const LearnerMembershipTransferAdmitResultDtoFailedStageEnum admit =
      _$learnerMembershipTransferAdmitResultDtoFailedStageEnum_admit;

  /// The refused or failed stage, if any
  @BuiltValueEnumConst(wireName: r'destination_decision')
  static const LearnerMembershipTransferAdmitResultDtoFailedStageEnum
  destinationDecision =
      _$learnerMembershipTransferAdmitResultDtoFailedStageEnum_destinationDecision;

  /// The refused or failed stage, if any
  @BuiltValueEnumConst(wireName: r'export')
  static const LearnerMembershipTransferAdmitResultDtoFailedStageEnum export_ =
      _$learnerMembershipTransferAdmitResultDtoFailedStageEnum_export_;

  /// The refused or failed stage, if any
  @BuiltValueEnumConst(wireName: r'handover')
  static const LearnerMembershipTransferAdmitResultDtoFailedStageEnum handover =
      _$learnerMembershipTransferAdmitResultDtoFailedStageEnum_handover;

  /// The refused or failed stage, if any
  @BuiltValueEnumConst(wireName: r'source_closure')
  static const LearnerMembershipTransferAdmitResultDtoFailedStageEnum
  sourceClosure =
      _$learnerMembershipTransferAdmitResultDtoFailedStageEnum_sourceClosure;

  /// The refused or failed stage, if any
  @BuiltValueEnumConst(wireName: r'destination_enrolment')
  static const LearnerMembershipTransferAdmitResultDtoFailedStageEnum
  destinationEnrolment =
      _$learnerMembershipTransferAdmitResultDtoFailedStageEnum_destinationEnrolment;

  /// The refused or failed stage, if any
  @BuiltValueEnumConst(wireName: r'compensation')
  static const LearnerMembershipTransferAdmitResultDtoFailedStageEnum
  compensation =
      _$learnerMembershipTransferAdmitResultDtoFailedStageEnum_compensation;

  static Serializer<LearnerMembershipTransferAdmitResultDtoFailedStageEnum>
  get serializer =>
      _$learnerMembershipTransferAdmitResultDtoFailedStageEnumSerializer;

  const LearnerMembershipTransferAdmitResultDtoFailedStageEnum._(String name)
    : super(name);

  static BuiltSet<LearnerMembershipTransferAdmitResultDtoFailedStageEnum>
  get values => _$learnerMembershipTransferAdmitResultDtoFailedStageEnumValues;
  static LearnerMembershipTransferAdmitResultDtoFailedStageEnum valueOf(
    String name,
  ) => _$learnerMembershipTransferAdmitResultDtoFailedStageEnumValueOf(name);
}

class LearnerMembershipTransferAdmitResultDtoNextStagesEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'request')
  static const LearnerMembershipTransferAdmitResultDtoNextStagesEnum request =
      _$learnerMembershipTransferAdmitResultDtoNextStagesEnum_request;
  @BuiltValueEnumConst(wireName: r'source_decision')
  static const LearnerMembershipTransferAdmitResultDtoNextStagesEnum
  sourceDecision =
      _$learnerMembershipTransferAdmitResultDtoNextStagesEnum_sourceDecision;
  @BuiltValueEnumConst(wireName: r'admit')
  static const LearnerMembershipTransferAdmitResultDtoNextStagesEnum admit =
      _$learnerMembershipTransferAdmitResultDtoNextStagesEnum_admit;
  @BuiltValueEnumConst(wireName: r'destination_decision')
  static const LearnerMembershipTransferAdmitResultDtoNextStagesEnum
  destinationDecision =
      _$learnerMembershipTransferAdmitResultDtoNextStagesEnum_destinationDecision;
  @BuiltValueEnumConst(wireName: r'export')
  static const LearnerMembershipTransferAdmitResultDtoNextStagesEnum export_ =
      _$learnerMembershipTransferAdmitResultDtoNextStagesEnum_export_;
  @BuiltValueEnumConst(wireName: r'handover')
  static const LearnerMembershipTransferAdmitResultDtoNextStagesEnum handover =
      _$learnerMembershipTransferAdmitResultDtoNextStagesEnum_handover;
  @BuiltValueEnumConst(wireName: r'source_closure')
  static const LearnerMembershipTransferAdmitResultDtoNextStagesEnum
  sourceClosure =
      _$learnerMembershipTransferAdmitResultDtoNextStagesEnum_sourceClosure;
  @BuiltValueEnumConst(wireName: r'destination_enrolment')
  static const LearnerMembershipTransferAdmitResultDtoNextStagesEnum
  destinationEnrolment =
      _$learnerMembershipTransferAdmitResultDtoNextStagesEnum_destinationEnrolment;
  @BuiltValueEnumConst(wireName: r'compensation')
  static const LearnerMembershipTransferAdmitResultDtoNextStagesEnum
  compensation =
      _$learnerMembershipTransferAdmitResultDtoNextStagesEnum_compensation;

  static Serializer<LearnerMembershipTransferAdmitResultDtoNextStagesEnum>
  get serializer =>
      _$learnerMembershipTransferAdmitResultDtoNextStagesEnumSerializer;

  const LearnerMembershipTransferAdmitResultDtoNextStagesEnum._(String name)
    : super(name);

  static BuiltSet<LearnerMembershipTransferAdmitResultDtoNextStagesEnum>
  get values => _$learnerMembershipTransferAdmitResultDtoNextStagesEnumValues;
  static LearnerMembershipTransferAdmitResultDtoNextStagesEnum valueOf(
    String name,
  ) => _$learnerMembershipTransferAdmitResultDtoNextStagesEnumValueOf(name);
}

class LearnerMembershipTransferAdmitResultDtoDestinationAccessEnum
    extends EnumClass {
  /// This feature never grants destination learner access
  @BuiltValueEnumConst(wireName: r'none')
  static const LearnerMembershipTransferAdmitResultDtoDestinationAccessEnum
  none = _$learnerMembershipTransferAdmitResultDtoDestinationAccessEnum_none;

  static Serializer<
    LearnerMembershipTransferAdmitResultDtoDestinationAccessEnum
  >
  get serializer =>
      _$learnerMembershipTransferAdmitResultDtoDestinationAccessEnumSerializer;

  const LearnerMembershipTransferAdmitResultDtoDestinationAccessEnum._(
    String name,
  ) : super(name);

  static BuiltSet<LearnerMembershipTransferAdmitResultDtoDestinationAccessEnum>
  get values =>
      _$learnerMembershipTransferAdmitResultDtoDestinationAccessEnumValues;
  static LearnerMembershipTransferAdmitResultDtoDestinationAccessEnum valueOf(
    String name,
  ) => _$learnerMembershipTransferAdmitResultDtoDestinationAccessEnumValueOf(
    name,
  );
}

class LearnerMembershipTransferAdmitResultDtoReconciliationStateEnum
    extends EnumClass {
  /// conflict: a possible duplicate of a local learner opened a reconciliation case (never a merge)
  @BuiltValueEnumConst(wireName: r'staged')
  static const LearnerMembershipTransferAdmitResultDtoReconciliationStateEnum
  staged =
      _$learnerMembershipTransferAdmitResultDtoReconciliationStateEnum_staged;

  /// conflict: a possible duplicate of a local learner opened a reconciliation case (never a merge)
  @BuiltValueEnumConst(wireName: r'conflict')
  static const LearnerMembershipTransferAdmitResultDtoReconciliationStateEnum
  conflict =
      _$learnerMembershipTransferAdmitResultDtoReconciliationStateEnum_conflict;

  static Serializer<
    LearnerMembershipTransferAdmitResultDtoReconciliationStateEnum
  >
  get serializer =>
      _$learnerMembershipTransferAdmitResultDtoReconciliationStateEnumSerializer;

  const LearnerMembershipTransferAdmitResultDtoReconciliationStateEnum._(
    String name,
  ) : super(name);

  static BuiltSet<
    LearnerMembershipTransferAdmitResultDtoReconciliationStateEnum
  >
  get values =>
      _$learnerMembershipTransferAdmitResultDtoReconciliationStateEnumValues;
  static LearnerMembershipTransferAdmitResultDtoReconciliationStateEnum valueOf(
    String name,
  ) => _$learnerMembershipTransferAdmitResultDtoReconciliationStateEnumValueOf(
    name,
  );
}
