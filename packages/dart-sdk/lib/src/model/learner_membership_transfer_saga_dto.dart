//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'learner_membership_transfer_saga_dto.g.dart';

/// LearnerMembershipTransferSagaDto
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
@BuiltValue()
abstract class LearnerMembershipTransferSagaDto
    implements
        Built<
          LearnerMembershipTransferSagaDto,
          LearnerMembershipTransferSagaDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'direction')
  LearnerMembershipTransferSagaDtoDirectionEnum get direction;
  // enum directionEnum {  out,  in,  };

  @BuiltValueField(wireName: r'state')
  LearnerMembershipTransferSagaDtoStateEnum get state;
  // enum stateEnum {  requested,  source_approved,  source_refused,  staged,  reconciliation_open,  destination_accepted,  destination_rejected,  packet_issued,  handed_over,  source_closed,  destination_failed,  completed,  compensated,  };

  /// True only in state completed; never for a pending, refused or failed saga
  @BuiltValueField(wireName: r'completed')
  bool get completed;

  /// The refused or failed stage, if any
  @BuiltValueField(wireName: r'failed_stage')
  LearnerMembershipTransferSagaDtoFailedStageEnum? get failedStage;
  // enum failedStageEnum {  request,  source_decision,  admit,  destination_decision,  export,  handover,  source_closure,  destination_enrolment,  compensation,  };

  /// Stages that may be recorded next
  @BuiltValueField(wireName: r'next_stages')
  BuiltList<LearnerMembershipTransferSagaDtoNextStagesEnum> get nextStages;
  // enum nextStagesEnum {  request,  source_decision,  admit,  destination_decision,  export,  handover,  source_closure,  destination_enrolment,  compensation,  };

  /// This feature never grants destination learner access
  @BuiltValueField(wireName: r'destination_access')
  LearnerMembershipTransferSagaDtoDestinationAccessEnum get destinationAccess;
  // enum destinationAccessEnum {  none,  };

  /// Local learner (transfer-out only)
  @BuiltValueField(wireName: r'learner_id')
  String? get learnerId;

  @BuiltValueField(wireName: r'counterpart_ref')
  String get counterpartRef;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  LearnerMembershipTransferSagaDto._();

  factory LearnerMembershipTransferSagaDto([
    void updates(LearnerMembershipTransferSagaDtoBuilder b),
  ]) = _$LearnerMembershipTransferSagaDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LearnerMembershipTransferSagaDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LearnerMembershipTransferSagaDto> get serializer =>
      _$LearnerMembershipTransferSagaDtoSerializer();
}

class _$LearnerMembershipTransferSagaDtoSerializer
    implements PrimitiveSerializer<LearnerMembershipTransferSagaDto> {
  @override
  final Iterable<Type> types = const [
    LearnerMembershipTransferSagaDto,
    _$LearnerMembershipTransferSagaDto,
  ];

  @override
  final String wireName = r'LearnerMembershipTransferSagaDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LearnerMembershipTransferSagaDto object, {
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
        LearnerMembershipTransferSagaDtoDirectionEnum,
      ),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(LearnerMembershipTransferSagaDtoStateEnum),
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
              LearnerMembershipTransferSagaDtoFailedStageEnum,
            ),
          );
    yield r'next_stages';
    yield serializers.serialize(
      object.nextStages,
      specifiedType: const FullType(BuiltList, [
        FullType(LearnerMembershipTransferSagaDtoNextStagesEnum),
      ]),
    );
    yield r'destination_access';
    yield serializers.serialize(
      object.destinationAccess,
      specifiedType: const FullType(
        LearnerMembershipTransferSagaDtoDestinationAccessEnum,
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
  }

  @override
  Object serialize(
    Serializers serializers,
    LearnerMembershipTransferSagaDto object, {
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
    required LearnerMembershipTransferSagaDtoBuilder result,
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
                      LearnerMembershipTransferSagaDtoDirectionEnum,
                    ),
                  )
                  as LearnerMembershipTransferSagaDtoDirectionEnum;
          result.direction = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LearnerMembershipTransferSagaDtoStateEnum,
                    ),
                  )
                  as LearnerMembershipTransferSagaDtoStateEnum;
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
                      LearnerMembershipTransferSagaDtoFailedStageEnum,
                    ),
                  )
                  as LearnerMembershipTransferSagaDtoFailedStageEnum?;
          if (valueDes == null) continue;
          result.failedStage = valueDes;
          break;
        case r'next_stages':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(LearnerMembershipTransferSagaDtoNextStagesEnum),
                    ]),
                  )
                  as BuiltList<LearnerMembershipTransferSagaDtoNextStagesEnum>;
          result.nextStages.replace(valueDes);
          break;
        case r'destination_access':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LearnerMembershipTransferSagaDtoDestinationAccessEnum,
                    ),
                  )
                  as LearnerMembershipTransferSagaDtoDestinationAccessEnum;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LearnerMembershipTransferSagaDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LearnerMembershipTransferSagaDtoBuilder();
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

class LearnerMembershipTransferSagaDtoDirectionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'out')
  static const LearnerMembershipTransferSagaDtoDirectionEnum out_ =
      _$learnerMembershipTransferSagaDtoDirectionEnum_out_;
  @BuiltValueEnumConst(wireName: r'in')
  static const LearnerMembershipTransferSagaDtoDirectionEnum in_ =
      _$learnerMembershipTransferSagaDtoDirectionEnum_in_;

  static Serializer<LearnerMembershipTransferSagaDtoDirectionEnum>
  get serializer => _$learnerMembershipTransferSagaDtoDirectionEnumSerializer;

  const LearnerMembershipTransferSagaDtoDirectionEnum._(String name)
    : super(name);

  static BuiltSet<LearnerMembershipTransferSagaDtoDirectionEnum> get values =>
      _$learnerMembershipTransferSagaDtoDirectionEnumValues;
  static LearnerMembershipTransferSagaDtoDirectionEnum valueOf(String name) =>
      _$learnerMembershipTransferSagaDtoDirectionEnumValueOf(name);
}

class LearnerMembershipTransferSagaDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'requested')
  static const LearnerMembershipTransferSagaDtoStateEnum requested =
      _$learnerMembershipTransferSagaDtoStateEnum_requested;
  @BuiltValueEnumConst(wireName: r'source_approved')
  static const LearnerMembershipTransferSagaDtoStateEnum sourceApproved =
      _$learnerMembershipTransferSagaDtoStateEnum_sourceApproved;
  @BuiltValueEnumConst(wireName: r'source_refused')
  static const LearnerMembershipTransferSagaDtoStateEnum sourceRefused =
      _$learnerMembershipTransferSagaDtoStateEnum_sourceRefused;
  @BuiltValueEnumConst(wireName: r'staged')
  static const LearnerMembershipTransferSagaDtoStateEnum staged =
      _$learnerMembershipTransferSagaDtoStateEnum_staged;
  @BuiltValueEnumConst(wireName: r'reconciliation_open')
  static const LearnerMembershipTransferSagaDtoStateEnum reconciliationOpen =
      _$learnerMembershipTransferSagaDtoStateEnum_reconciliationOpen;
  @BuiltValueEnumConst(wireName: r'destination_accepted')
  static const LearnerMembershipTransferSagaDtoStateEnum destinationAccepted =
      _$learnerMembershipTransferSagaDtoStateEnum_destinationAccepted;
  @BuiltValueEnumConst(wireName: r'destination_rejected')
  static const LearnerMembershipTransferSagaDtoStateEnum destinationRejected =
      _$learnerMembershipTransferSagaDtoStateEnum_destinationRejected;
  @BuiltValueEnumConst(wireName: r'packet_issued')
  static const LearnerMembershipTransferSagaDtoStateEnum packetIssued =
      _$learnerMembershipTransferSagaDtoStateEnum_packetIssued;
  @BuiltValueEnumConst(wireName: r'handed_over')
  static const LearnerMembershipTransferSagaDtoStateEnum handedOver =
      _$learnerMembershipTransferSagaDtoStateEnum_handedOver;
  @BuiltValueEnumConst(wireName: r'source_closed')
  static const LearnerMembershipTransferSagaDtoStateEnum sourceClosed =
      _$learnerMembershipTransferSagaDtoStateEnum_sourceClosed;
  @BuiltValueEnumConst(wireName: r'destination_failed')
  static const LearnerMembershipTransferSagaDtoStateEnum destinationFailed =
      _$learnerMembershipTransferSagaDtoStateEnum_destinationFailed;
  @BuiltValueEnumConst(wireName: r'completed')
  static const LearnerMembershipTransferSagaDtoStateEnum completed =
      _$learnerMembershipTransferSagaDtoStateEnum_completed;
  @BuiltValueEnumConst(wireName: r'compensated')
  static const LearnerMembershipTransferSagaDtoStateEnum compensated =
      _$learnerMembershipTransferSagaDtoStateEnum_compensated;

  static Serializer<LearnerMembershipTransferSagaDtoStateEnum> get serializer =>
      _$learnerMembershipTransferSagaDtoStateEnumSerializer;

  const LearnerMembershipTransferSagaDtoStateEnum._(String name) : super(name);

  static BuiltSet<LearnerMembershipTransferSagaDtoStateEnum> get values =>
      _$learnerMembershipTransferSagaDtoStateEnumValues;
  static LearnerMembershipTransferSagaDtoStateEnum valueOf(String name) =>
      _$learnerMembershipTransferSagaDtoStateEnumValueOf(name);
}

class LearnerMembershipTransferSagaDtoFailedStageEnum extends EnumClass {
  /// The refused or failed stage, if any
  @BuiltValueEnumConst(wireName: r'request')
  static const LearnerMembershipTransferSagaDtoFailedStageEnum request =
      _$learnerMembershipTransferSagaDtoFailedStageEnum_request;

  /// The refused or failed stage, if any
  @BuiltValueEnumConst(wireName: r'source_decision')
  static const LearnerMembershipTransferSagaDtoFailedStageEnum sourceDecision =
      _$learnerMembershipTransferSagaDtoFailedStageEnum_sourceDecision;

  /// The refused or failed stage, if any
  @BuiltValueEnumConst(wireName: r'admit')
  static const LearnerMembershipTransferSagaDtoFailedStageEnum admit =
      _$learnerMembershipTransferSagaDtoFailedStageEnum_admit;

  /// The refused or failed stage, if any
  @BuiltValueEnumConst(wireName: r'destination_decision')
  static const LearnerMembershipTransferSagaDtoFailedStageEnum
  destinationDecision =
      _$learnerMembershipTransferSagaDtoFailedStageEnum_destinationDecision;

  /// The refused or failed stage, if any
  @BuiltValueEnumConst(wireName: r'export')
  static const LearnerMembershipTransferSagaDtoFailedStageEnum export_ =
      _$learnerMembershipTransferSagaDtoFailedStageEnum_export_;

  /// The refused or failed stage, if any
  @BuiltValueEnumConst(wireName: r'handover')
  static const LearnerMembershipTransferSagaDtoFailedStageEnum handover =
      _$learnerMembershipTransferSagaDtoFailedStageEnum_handover;

  /// The refused or failed stage, if any
  @BuiltValueEnumConst(wireName: r'source_closure')
  static const LearnerMembershipTransferSagaDtoFailedStageEnum sourceClosure =
      _$learnerMembershipTransferSagaDtoFailedStageEnum_sourceClosure;

  /// The refused or failed stage, if any
  @BuiltValueEnumConst(wireName: r'destination_enrolment')
  static const LearnerMembershipTransferSagaDtoFailedStageEnum
  destinationEnrolment =
      _$learnerMembershipTransferSagaDtoFailedStageEnum_destinationEnrolment;

  /// The refused or failed stage, if any
  @BuiltValueEnumConst(wireName: r'compensation')
  static const LearnerMembershipTransferSagaDtoFailedStageEnum compensation =
      _$learnerMembershipTransferSagaDtoFailedStageEnum_compensation;

  static Serializer<LearnerMembershipTransferSagaDtoFailedStageEnum>
  get serializer => _$learnerMembershipTransferSagaDtoFailedStageEnumSerializer;

  const LearnerMembershipTransferSagaDtoFailedStageEnum._(String name)
    : super(name);

  static BuiltSet<LearnerMembershipTransferSagaDtoFailedStageEnum> get values =>
      _$learnerMembershipTransferSagaDtoFailedStageEnumValues;
  static LearnerMembershipTransferSagaDtoFailedStageEnum valueOf(String name) =>
      _$learnerMembershipTransferSagaDtoFailedStageEnumValueOf(name);
}

class LearnerMembershipTransferSagaDtoNextStagesEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'request')
  static const LearnerMembershipTransferSagaDtoNextStagesEnum request =
      _$learnerMembershipTransferSagaDtoNextStagesEnum_request;
  @BuiltValueEnumConst(wireName: r'source_decision')
  static const LearnerMembershipTransferSagaDtoNextStagesEnum sourceDecision =
      _$learnerMembershipTransferSagaDtoNextStagesEnum_sourceDecision;
  @BuiltValueEnumConst(wireName: r'admit')
  static const LearnerMembershipTransferSagaDtoNextStagesEnum admit =
      _$learnerMembershipTransferSagaDtoNextStagesEnum_admit;
  @BuiltValueEnumConst(wireName: r'destination_decision')
  static const LearnerMembershipTransferSagaDtoNextStagesEnum
  destinationDecision =
      _$learnerMembershipTransferSagaDtoNextStagesEnum_destinationDecision;
  @BuiltValueEnumConst(wireName: r'export')
  static const LearnerMembershipTransferSagaDtoNextStagesEnum export_ =
      _$learnerMembershipTransferSagaDtoNextStagesEnum_export_;
  @BuiltValueEnumConst(wireName: r'handover')
  static const LearnerMembershipTransferSagaDtoNextStagesEnum handover =
      _$learnerMembershipTransferSagaDtoNextStagesEnum_handover;
  @BuiltValueEnumConst(wireName: r'source_closure')
  static const LearnerMembershipTransferSagaDtoNextStagesEnum sourceClosure =
      _$learnerMembershipTransferSagaDtoNextStagesEnum_sourceClosure;
  @BuiltValueEnumConst(wireName: r'destination_enrolment')
  static const LearnerMembershipTransferSagaDtoNextStagesEnum
  destinationEnrolment =
      _$learnerMembershipTransferSagaDtoNextStagesEnum_destinationEnrolment;
  @BuiltValueEnumConst(wireName: r'compensation')
  static const LearnerMembershipTransferSagaDtoNextStagesEnum compensation =
      _$learnerMembershipTransferSagaDtoNextStagesEnum_compensation;

  static Serializer<LearnerMembershipTransferSagaDtoNextStagesEnum>
  get serializer => _$learnerMembershipTransferSagaDtoNextStagesEnumSerializer;

  const LearnerMembershipTransferSagaDtoNextStagesEnum._(String name)
    : super(name);

  static BuiltSet<LearnerMembershipTransferSagaDtoNextStagesEnum> get values =>
      _$learnerMembershipTransferSagaDtoNextStagesEnumValues;
  static LearnerMembershipTransferSagaDtoNextStagesEnum valueOf(String name) =>
      _$learnerMembershipTransferSagaDtoNextStagesEnumValueOf(name);
}

class LearnerMembershipTransferSagaDtoDestinationAccessEnum extends EnumClass {
  /// This feature never grants destination learner access
  @BuiltValueEnumConst(wireName: r'none')
  static const LearnerMembershipTransferSagaDtoDestinationAccessEnum none =
      _$learnerMembershipTransferSagaDtoDestinationAccessEnum_none;

  static Serializer<LearnerMembershipTransferSagaDtoDestinationAccessEnum>
  get serializer =>
      _$learnerMembershipTransferSagaDtoDestinationAccessEnumSerializer;

  const LearnerMembershipTransferSagaDtoDestinationAccessEnum._(String name)
    : super(name);

  static BuiltSet<LearnerMembershipTransferSagaDtoDestinationAccessEnum>
  get values => _$learnerMembershipTransferSagaDtoDestinationAccessEnumValues;
  static LearnerMembershipTransferSagaDtoDestinationAccessEnum valueOf(
    String name,
  ) => _$learnerMembershipTransferSagaDtoDestinationAccessEnumValueOf(name);
}
