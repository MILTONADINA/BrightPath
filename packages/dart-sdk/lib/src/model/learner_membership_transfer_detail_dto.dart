//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/learner_membership_transfer_stage_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'learner_membership_transfer_detail_dto.g.dart';

/// LearnerMembershipTransferDetailDto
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
/// * [stages]
/// * [stagesComplete] - False when the saga has more than 100 stage rows (never expected)
@BuiltValue()
abstract class LearnerMembershipTransferDetailDto
    implements
        Built<
          LearnerMembershipTransferDetailDto,
          LearnerMembershipTransferDetailDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'direction')
  LearnerMembershipTransferDetailDtoDirectionEnum get direction;
  // enum directionEnum {  out,  in,  };

  @BuiltValueField(wireName: r'state')
  LearnerMembershipTransferDetailDtoStateEnum get state;
  // enum stateEnum {  requested,  source_approved,  source_refused,  staged,  reconciliation_open,  destination_accepted,  destination_rejected,  packet_issued,  handed_over,  source_closed,  destination_failed,  completed,  compensated,  };

  /// True only in state completed; never for a pending, refused or failed saga
  @BuiltValueField(wireName: r'completed')
  bool get completed;

  /// The refused or failed stage, if any
  @BuiltValueField(wireName: r'failed_stage')
  LearnerMembershipTransferDetailDtoFailedStageEnum? get failedStage;
  // enum failedStageEnum {  request,  source_decision,  admit,  destination_decision,  export,  handover,  source_closure,  destination_enrolment,  compensation,  };

  /// Stages that may be recorded next
  @BuiltValueField(wireName: r'next_stages')
  BuiltList<LearnerMembershipTransferDetailDtoNextStagesEnum> get nextStages;
  // enum nextStagesEnum {  request,  source_decision,  admit,  destination_decision,  export,  handover,  source_closure,  destination_enrolment,  compensation,  };

  /// This feature never grants destination learner access
  @BuiltValueField(wireName: r'destination_access')
  LearnerMembershipTransferDetailDtoDestinationAccessEnum get destinationAccess;
  // enum destinationAccessEnum {  none,  };

  /// Local learner (transfer-out only)
  @BuiltValueField(wireName: r'learner_id')
  String? get learnerId;

  @BuiltValueField(wireName: r'counterpart_ref')
  String get counterpartRef;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'stages')
  BuiltList<LearnerMembershipTransferStageDto> get stages;

  /// False when the saga has more than 100 stage rows (never expected)
  @BuiltValueField(wireName: r'stages_complete')
  bool get stagesComplete;

  LearnerMembershipTransferDetailDto._();

  factory LearnerMembershipTransferDetailDto([
    void updates(LearnerMembershipTransferDetailDtoBuilder b),
  ]) = _$LearnerMembershipTransferDetailDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LearnerMembershipTransferDetailDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LearnerMembershipTransferDetailDto> get serializer =>
      _$LearnerMembershipTransferDetailDtoSerializer();
}

class _$LearnerMembershipTransferDetailDtoSerializer
    implements PrimitiveSerializer<LearnerMembershipTransferDetailDto> {
  @override
  final Iterable<Type> types = const [
    LearnerMembershipTransferDetailDto,
    _$LearnerMembershipTransferDetailDto,
  ];

  @override
  final String wireName = r'LearnerMembershipTransferDetailDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LearnerMembershipTransferDetailDto object, {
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
        LearnerMembershipTransferDetailDtoDirectionEnum,
      ),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        LearnerMembershipTransferDetailDtoStateEnum,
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
              LearnerMembershipTransferDetailDtoFailedStageEnum,
            ),
          );
    yield r'next_stages';
    yield serializers.serialize(
      object.nextStages,
      specifiedType: const FullType(BuiltList, [
        FullType(LearnerMembershipTransferDetailDtoNextStagesEnum),
      ]),
    );
    yield r'destination_access';
    yield serializers.serialize(
      object.destinationAccess,
      specifiedType: const FullType(
        LearnerMembershipTransferDetailDtoDestinationAccessEnum,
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
    yield r'stages';
    yield serializers.serialize(
      object.stages,
      specifiedType: const FullType(BuiltList, [
        FullType(LearnerMembershipTransferStageDto),
      ]),
    );
    yield r'stages_complete';
    yield serializers.serialize(
      object.stagesComplete,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LearnerMembershipTransferDetailDto object, {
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
    required LearnerMembershipTransferDetailDtoBuilder result,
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
                      LearnerMembershipTransferDetailDtoDirectionEnum,
                    ),
                  )
                  as LearnerMembershipTransferDetailDtoDirectionEnum;
          result.direction = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LearnerMembershipTransferDetailDtoStateEnum,
                    ),
                  )
                  as LearnerMembershipTransferDetailDtoStateEnum;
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
                      LearnerMembershipTransferDetailDtoFailedStageEnum,
                    ),
                  )
                  as LearnerMembershipTransferDetailDtoFailedStageEnum?;
          if (valueDes == null) continue;
          result.failedStage = valueDes;
          break;
        case r'next_stages':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(
                        LearnerMembershipTransferDetailDtoNextStagesEnum,
                      ),
                    ]),
                  )
                  as BuiltList<
                    LearnerMembershipTransferDetailDtoNextStagesEnum
                  >;
          result.nextStages.replace(valueDes);
          break;
        case r'destination_access':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LearnerMembershipTransferDetailDtoDestinationAccessEnum,
                    ),
                  )
                  as LearnerMembershipTransferDetailDtoDestinationAccessEnum;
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
        case r'stages':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(LearnerMembershipTransferStageDto),
                    ]),
                  )
                  as BuiltList<LearnerMembershipTransferStageDto>;
          result.stages.replace(valueDes);
          break;
        case r'stages_complete':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.stagesComplete = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LearnerMembershipTransferDetailDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LearnerMembershipTransferDetailDtoBuilder();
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

class LearnerMembershipTransferDetailDtoDirectionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'out')
  static const LearnerMembershipTransferDetailDtoDirectionEnum out_ =
      _$learnerMembershipTransferDetailDtoDirectionEnum_out_;
  @BuiltValueEnumConst(wireName: r'in')
  static const LearnerMembershipTransferDetailDtoDirectionEnum in_ =
      _$learnerMembershipTransferDetailDtoDirectionEnum_in_;

  static Serializer<LearnerMembershipTransferDetailDtoDirectionEnum>
  get serializer => _$learnerMembershipTransferDetailDtoDirectionEnumSerializer;

  const LearnerMembershipTransferDetailDtoDirectionEnum._(String name)
    : super(name);

  static BuiltSet<LearnerMembershipTransferDetailDtoDirectionEnum> get values =>
      _$learnerMembershipTransferDetailDtoDirectionEnumValues;
  static LearnerMembershipTransferDetailDtoDirectionEnum valueOf(String name) =>
      _$learnerMembershipTransferDetailDtoDirectionEnumValueOf(name);
}

class LearnerMembershipTransferDetailDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'requested')
  static const LearnerMembershipTransferDetailDtoStateEnum requested =
      _$learnerMembershipTransferDetailDtoStateEnum_requested;
  @BuiltValueEnumConst(wireName: r'source_approved')
  static const LearnerMembershipTransferDetailDtoStateEnum sourceApproved =
      _$learnerMembershipTransferDetailDtoStateEnum_sourceApproved;
  @BuiltValueEnumConst(wireName: r'source_refused')
  static const LearnerMembershipTransferDetailDtoStateEnum sourceRefused =
      _$learnerMembershipTransferDetailDtoStateEnum_sourceRefused;
  @BuiltValueEnumConst(wireName: r'staged')
  static const LearnerMembershipTransferDetailDtoStateEnum staged =
      _$learnerMembershipTransferDetailDtoStateEnum_staged;
  @BuiltValueEnumConst(wireName: r'reconciliation_open')
  static const LearnerMembershipTransferDetailDtoStateEnum reconciliationOpen =
      _$learnerMembershipTransferDetailDtoStateEnum_reconciliationOpen;
  @BuiltValueEnumConst(wireName: r'destination_accepted')
  static const LearnerMembershipTransferDetailDtoStateEnum destinationAccepted =
      _$learnerMembershipTransferDetailDtoStateEnum_destinationAccepted;
  @BuiltValueEnumConst(wireName: r'destination_rejected')
  static const LearnerMembershipTransferDetailDtoStateEnum destinationRejected =
      _$learnerMembershipTransferDetailDtoStateEnum_destinationRejected;
  @BuiltValueEnumConst(wireName: r'packet_issued')
  static const LearnerMembershipTransferDetailDtoStateEnum packetIssued =
      _$learnerMembershipTransferDetailDtoStateEnum_packetIssued;
  @BuiltValueEnumConst(wireName: r'handed_over')
  static const LearnerMembershipTransferDetailDtoStateEnum handedOver =
      _$learnerMembershipTransferDetailDtoStateEnum_handedOver;
  @BuiltValueEnumConst(wireName: r'source_closed')
  static const LearnerMembershipTransferDetailDtoStateEnum sourceClosed =
      _$learnerMembershipTransferDetailDtoStateEnum_sourceClosed;
  @BuiltValueEnumConst(wireName: r'destination_failed')
  static const LearnerMembershipTransferDetailDtoStateEnum destinationFailed =
      _$learnerMembershipTransferDetailDtoStateEnum_destinationFailed;
  @BuiltValueEnumConst(wireName: r'completed')
  static const LearnerMembershipTransferDetailDtoStateEnum completed =
      _$learnerMembershipTransferDetailDtoStateEnum_completed;
  @BuiltValueEnumConst(wireName: r'compensated')
  static const LearnerMembershipTransferDetailDtoStateEnum compensated =
      _$learnerMembershipTransferDetailDtoStateEnum_compensated;

  static Serializer<LearnerMembershipTransferDetailDtoStateEnum>
  get serializer => _$learnerMembershipTransferDetailDtoStateEnumSerializer;

  const LearnerMembershipTransferDetailDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<LearnerMembershipTransferDetailDtoStateEnum> get values =>
      _$learnerMembershipTransferDetailDtoStateEnumValues;
  static LearnerMembershipTransferDetailDtoStateEnum valueOf(String name) =>
      _$learnerMembershipTransferDetailDtoStateEnumValueOf(name);
}

class LearnerMembershipTransferDetailDtoFailedStageEnum extends EnumClass {
  /// The refused or failed stage, if any
  @BuiltValueEnumConst(wireName: r'request')
  static const LearnerMembershipTransferDetailDtoFailedStageEnum request =
      _$learnerMembershipTransferDetailDtoFailedStageEnum_request;

  /// The refused or failed stage, if any
  @BuiltValueEnumConst(wireName: r'source_decision')
  static const LearnerMembershipTransferDetailDtoFailedStageEnum
  sourceDecision =
      _$learnerMembershipTransferDetailDtoFailedStageEnum_sourceDecision;

  /// The refused or failed stage, if any
  @BuiltValueEnumConst(wireName: r'admit')
  static const LearnerMembershipTransferDetailDtoFailedStageEnum admit =
      _$learnerMembershipTransferDetailDtoFailedStageEnum_admit;

  /// The refused or failed stage, if any
  @BuiltValueEnumConst(wireName: r'destination_decision')
  static const LearnerMembershipTransferDetailDtoFailedStageEnum
  destinationDecision =
      _$learnerMembershipTransferDetailDtoFailedStageEnum_destinationDecision;

  /// The refused or failed stage, if any
  @BuiltValueEnumConst(wireName: r'export')
  static const LearnerMembershipTransferDetailDtoFailedStageEnum export_ =
      _$learnerMembershipTransferDetailDtoFailedStageEnum_export_;

  /// The refused or failed stage, if any
  @BuiltValueEnumConst(wireName: r'handover')
  static const LearnerMembershipTransferDetailDtoFailedStageEnum handover =
      _$learnerMembershipTransferDetailDtoFailedStageEnum_handover;

  /// The refused or failed stage, if any
  @BuiltValueEnumConst(wireName: r'source_closure')
  static const LearnerMembershipTransferDetailDtoFailedStageEnum sourceClosure =
      _$learnerMembershipTransferDetailDtoFailedStageEnum_sourceClosure;

  /// The refused or failed stage, if any
  @BuiltValueEnumConst(wireName: r'destination_enrolment')
  static const LearnerMembershipTransferDetailDtoFailedStageEnum
  destinationEnrolment =
      _$learnerMembershipTransferDetailDtoFailedStageEnum_destinationEnrolment;

  /// The refused or failed stage, if any
  @BuiltValueEnumConst(wireName: r'compensation')
  static const LearnerMembershipTransferDetailDtoFailedStageEnum compensation =
      _$learnerMembershipTransferDetailDtoFailedStageEnum_compensation;

  static Serializer<LearnerMembershipTransferDetailDtoFailedStageEnum>
  get serializer =>
      _$learnerMembershipTransferDetailDtoFailedStageEnumSerializer;

  const LearnerMembershipTransferDetailDtoFailedStageEnum._(String name)
    : super(name);

  static BuiltSet<LearnerMembershipTransferDetailDtoFailedStageEnum>
  get values => _$learnerMembershipTransferDetailDtoFailedStageEnumValues;
  static LearnerMembershipTransferDetailDtoFailedStageEnum valueOf(
    String name,
  ) => _$learnerMembershipTransferDetailDtoFailedStageEnumValueOf(name);
}

class LearnerMembershipTransferDetailDtoNextStagesEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'request')
  static const LearnerMembershipTransferDetailDtoNextStagesEnum request =
      _$learnerMembershipTransferDetailDtoNextStagesEnum_request;
  @BuiltValueEnumConst(wireName: r'source_decision')
  static const LearnerMembershipTransferDetailDtoNextStagesEnum sourceDecision =
      _$learnerMembershipTransferDetailDtoNextStagesEnum_sourceDecision;
  @BuiltValueEnumConst(wireName: r'admit')
  static const LearnerMembershipTransferDetailDtoNextStagesEnum admit =
      _$learnerMembershipTransferDetailDtoNextStagesEnum_admit;
  @BuiltValueEnumConst(wireName: r'destination_decision')
  static const LearnerMembershipTransferDetailDtoNextStagesEnum
  destinationDecision =
      _$learnerMembershipTransferDetailDtoNextStagesEnum_destinationDecision;
  @BuiltValueEnumConst(wireName: r'export')
  static const LearnerMembershipTransferDetailDtoNextStagesEnum export_ =
      _$learnerMembershipTransferDetailDtoNextStagesEnum_export_;
  @BuiltValueEnumConst(wireName: r'handover')
  static const LearnerMembershipTransferDetailDtoNextStagesEnum handover =
      _$learnerMembershipTransferDetailDtoNextStagesEnum_handover;
  @BuiltValueEnumConst(wireName: r'source_closure')
  static const LearnerMembershipTransferDetailDtoNextStagesEnum sourceClosure =
      _$learnerMembershipTransferDetailDtoNextStagesEnum_sourceClosure;
  @BuiltValueEnumConst(wireName: r'destination_enrolment')
  static const LearnerMembershipTransferDetailDtoNextStagesEnum
  destinationEnrolment =
      _$learnerMembershipTransferDetailDtoNextStagesEnum_destinationEnrolment;
  @BuiltValueEnumConst(wireName: r'compensation')
  static const LearnerMembershipTransferDetailDtoNextStagesEnum compensation =
      _$learnerMembershipTransferDetailDtoNextStagesEnum_compensation;

  static Serializer<LearnerMembershipTransferDetailDtoNextStagesEnum>
  get serializer =>
      _$learnerMembershipTransferDetailDtoNextStagesEnumSerializer;

  const LearnerMembershipTransferDetailDtoNextStagesEnum._(String name)
    : super(name);

  static BuiltSet<LearnerMembershipTransferDetailDtoNextStagesEnum>
  get values => _$learnerMembershipTransferDetailDtoNextStagesEnumValues;
  static LearnerMembershipTransferDetailDtoNextStagesEnum valueOf(
    String name,
  ) => _$learnerMembershipTransferDetailDtoNextStagesEnumValueOf(name);
}

class LearnerMembershipTransferDetailDtoDestinationAccessEnum
    extends EnumClass {
  /// This feature never grants destination learner access
  @BuiltValueEnumConst(wireName: r'none')
  static const LearnerMembershipTransferDetailDtoDestinationAccessEnum none =
      _$learnerMembershipTransferDetailDtoDestinationAccessEnum_none;

  static Serializer<LearnerMembershipTransferDetailDtoDestinationAccessEnum>
  get serializer =>
      _$learnerMembershipTransferDetailDtoDestinationAccessEnumSerializer;

  const LearnerMembershipTransferDetailDtoDestinationAccessEnum._(String name)
    : super(name);

  static BuiltSet<LearnerMembershipTransferDetailDtoDestinationAccessEnum>
  get values => _$learnerMembershipTransferDetailDtoDestinationAccessEnumValues;
  static LearnerMembershipTransferDetailDtoDestinationAccessEnum valueOf(
    String name,
  ) => _$learnerMembershipTransferDetailDtoDestinationAccessEnumValueOf(name);
}
