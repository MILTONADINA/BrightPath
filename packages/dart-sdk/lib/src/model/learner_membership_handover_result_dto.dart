//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/learner_membership_handover_packet_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/learner_membership_handover_delivery_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'learner_membership_handover_result_dto.g.dart';

/// LearnerMembershipHandoverResultDto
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
/// * [packet]
/// * [delivery]
/// * [irreversibleDownloadWarning]
@BuiltValue()
abstract class LearnerMembershipHandoverResultDto
    implements
        Built<
          LearnerMembershipHandoverResultDto,
          LearnerMembershipHandoverResultDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'direction')
  LearnerMembershipHandoverResultDtoDirectionEnum get direction;
  // enum directionEnum {  out,  in,  };

  @BuiltValueField(wireName: r'state')
  LearnerMembershipHandoverResultDtoStateEnum get state;
  // enum stateEnum {  requested,  source_approved,  source_refused,  staged,  reconciliation_open,  destination_accepted,  destination_rejected,  packet_issued,  handed_over,  source_closed,  destination_failed,  completed,  compensated,  };

  /// True only in state completed; never for a pending, refused or failed saga
  @BuiltValueField(wireName: r'completed')
  bool get completed;

  /// The refused or failed stage, if any
  @BuiltValueField(wireName: r'failed_stage')
  LearnerMembershipHandoverResultDtoFailedStageEnum? get failedStage;
  // enum failedStageEnum {  request,  source_decision,  admit,  destination_decision,  export,  handover,  source_closure,  destination_enrolment,  compensation,  };

  /// Stages that may be recorded next
  @BuiltValueField(wireName: r'next_stages')
  BuiltList<LearnerMembershipHandoverResultDtoNextStagesEnum> get nextStages;
  // enum nextStagesEnum {  request,  source_decision,  admit,  destination_decision,  export,  handover,  source_closure,  destination_enrolment,  compensation,  };

  /// This feature never grants destination learner access
  @BuiltValueField(wireName: r'destination_access')
  LearnerMembershipHandoverResultDtoDestinationAccessEnum get destinationAccess;
  // enum destinationAccessEnum {  none,  };

  /// Local learner (transfer-out only)
  @BuiltValueField(wireName: r'learner_id')
  String? get learnerId;

  @BuiltValueField(wireName: r'counterpart_ref')
  String get counterpartRef;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'packet')
  LearnerMembershipHandoverPacketDto get packet;

  @BuiltValueField(wireName: r'delivery')
  LearnerMembershipHandoverDeliveryDto? get delivery;

  @BuiltValueField(wireName: r'irreversible_download_warning')
  String get irreversibleDownloadWarning;

  LearnerMembershipHandoverResultDto._();

  factory LearnerMembershipHandoverResultDto([
    void updates(LearnerMembershipHandoverResultDtoBuilder b),
  ]) = _$LearnerMembershipHandoverResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LearnerMembershipHandoverResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LearnerMembershipHandoverResultDto> get serializer =>
      _$LearnerMembershipHandoverResultDtoSerializer();
}

class _$LearnerMembershipHandoverResultDtoSerializer
    implements PrimitiveSerializer<LearnerMembershipHandoverResultDto> {
  @override
  final Iterable<Type> types = const [
    LearnerMembershipHandoverResultDto,
    _$LearnerMembershipHandoverResultDto,
  ];

  @override
  final String wireName = r'LearnerMembershipHandoverResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LearnerMembershipHandoverResultDto object, {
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
        LearnerMembershipHandoverResultDtoDirectionEnum,
      ),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        LearnerMembershipHandoverResultDtoStateEnum,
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
              LearnerMembershipHandoverResultDtoFailedStageEnum,
            ),
          );
    yield r'next_stages';
    yield serializers.serialize(
      object.nextStages,
      specifiedType: const FullType(BuiltList, [
        FullType(LearnerMembershipHandoverResultDtoNextStagesEnum),
      ]),
    );
    yield r'destination_access';
    yield serializers.serialize(
      object.destinationAccess,
      specifiedType: const FullType(
        LearnerMembershipHandoverResultDtoDestinationAccessEnum,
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
    yield r'packet';
    yield serializers.serialize(
      object.packet,
      specifiedType: const FullType(LearnerMembershipHandoverPacketDto),
    );
    yield r'delivery';
    yield object.delivery == null
        ? null
        : serializers.serialize(
            object.delivery,
            specifiedType: const FullType.nullable(
              LearnerMembershipHandoverDeliveryDto,
            ),
          );
    yield r'irreversible_download_warning';
    yield serializers.serialize(
      object.irreversibleDownloadWarning,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LearnerMembershipHandoverResultDto object, {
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
    required LearnerMembershipHandoverResultDtoBuilder result,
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
                      LearnerMembershipHandoverResultDtoDirectionEnum,
                    ),
                  )
                  as LearnerMembershipHandoverResultDtoDirectionEnum;
          result.direction = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LearnerMembershipHandoverResultDtoStateEnum,
                    ),
                  )
                  as LearnerMembershipHandoverResultDtoStateEnum;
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
                      LearnerMembershipHandoverResultDtoFailedStageEnum,
                    ),
                  )
                  as LearnerMembershipHandoverResultDtoFailedStageEnum?;
          if (valueDes == null) continue;
          result.failedStage = valueDes;
          break;
        case r'next_stages':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(
                        LearnerMembershipHandoverResultDtoNextStagesEnum,
                      ),
                    ]),
                  )
                  as BuiltList<
                    LearnerMembershipHandoverResultDtoNextStagesEnum
                  >;
          result.nextStages.replace(valueDes);
          break;
        case r'destination_access':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LearnerMembershipHandoverResultDtoDestinationAccessEnum,
                    ),
                  )
                  as LearnerMembershipHandoverResultDtoDestinationAccessEnum;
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
        case r'packet':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LearnerMembershipHandoverPacketDto,
                    ),
                  )
                  as LearnerMembershipHandoverPacketDto;
          result.packet.replace(valueDes);
          break;
        case r'delivery':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      LearnerMembershipHandoverDeliveryDto,
                    ),
                  )
                  as LearnerMembershipHandoverDeliveryDto?;
          if (valueDes == null) continue;
          result.delivery.replace(valueDes);
          break;
        case r'irreversible_download_warning':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.irreversibleDownloadWarning = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LearnerMembershipHandoverResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LearnerMembershipHandoverResultDtoBuilder();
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

class LearnerMembershipHandoverResultDtoDirectionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'out')
  static const LearnerMembershipHandoverResultDtoDirectionEnum out_ =
      _$learnerMembershipHandoverResultDtoDirectionEnum_out_;
  @BuiltValueEnumConst(wireName: r'in')
  static const LearnerMembershipHandoverResultDtoDirectionEnum in_ =
      _$learnerMembershipHandoverResultDtoDirectionEnum_in_;

  static Serializer<LearnerMembershipHandoverResultDtoDirectionEnum>
  get serializer => _$learnerMembershipHandoverResultDtoDirectionEnumSerializer;

  const LearnerMembershipHandoverResultDtoDirectionEnum._(String name)
    : super(name);

  static BuiltSet<LearnerMembershipHandoverResultDtoDirectionEnum> get values =>
      _$learnerMembershipHandoverResultDtoDirectionEnumValues;
  static LearnerMembershipHandoverResultDtoDirectionEnum valueOf(String name) =>
      _$learnerMembershipHandoverResultDtoDirectionEnumValueOf(name);
}

class LearnerMembershipHandoverResultDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'requested')
  static const LearnerMembershipHandoverResultDtoStateEnum requested =
      _$learnerMembershipHandoverResultDtoStateEnum_requested;
  @BuiltValueEnumConst(wireName: r'source_approved')
  static const LearnerMembershipHandoverResultDtoStateEnum sourceApproved =
      _$learnerMembershipHandoverResultDtoStateEnum_sourceApproved;
  @BuiltValueEnumConst(wireName: r'source_refused')
  static const LearnerMembershipHandoverResultDtoStateEnum sourceRefused =
      _$learnerMembershipHandoverResultDtoStateEnum_sourceRefused;
  @BuiltValueEnumConst(wireName: r'staged')
  static const LearnerMembershipHandoverResultDtoStateEnum staged =
      _$learnerMembershipHandoverResultDtoStateEnum_staged;
  @BuiltValueEnumConst(wireName: r'reconciliation_open')
  static const LearnerMembershipHandoverResultDtoStateEnum reconciliationOpen =
      _$learnerMembershipHandoverResultDtoStateEnum_reconciliationOpen;
  @BuiltValueEnumConst(wireName: r'destination_accepted')
  static const LearnerMembershipHandoverResultDtoStateEnum destinationAccepted =
      _$learnerMembershipHandoverResultDtoStateEnum_destinationAccepted;
  @BuiltValueEnumConst(wireName: r'destination_rejected')
  static const LearnerMembershipHandoverResultDtoStateEnum destinationRejected =
      _$learnerMembershipHandoverResultDtoStateEnum_destinationRejected;
  @BuiltValueEnumConst(wireName: r'packet_issued')
  static const LearnerMembershipHandoverResultDtoStateEnum packetIssued =
      _$learnerMembershipHandoverResultDtoStateEnum_packetIssued;
  @BuiltValueEnumConst(wireName: r'handed_over')
  static const LearnerMembershipHandoverResultDtoStateEnum handedOver =
      _$learnerMembershipHandoverResultDtoStateEnum_handedOver;
  @BuiltValueEnumConst(wireName: r'source_closed')
  static const LearnerMembershipHandoverResultDtoStateEnum sourceClosed =
      _$learnerMembershipHandoverResultDtoStateEnum_sourceClosed;
  @BuiltValueEnumConst(wireName: r'destination_failed')
  static const LearnerMembershipHandoverResultDtoStateEnum destinationFailed =
      _$learnerMembershipHandoverResultDtoStateEnum_destinationFailed;
  @BuiltValueEnumConst(wireName: r'completed')
  static const LearnerMembershipHandoverResultDtoStateEnum completed =
      _$learnerMembershipHandoverResultDtoStateEnum_completed;
  @BuiltValueEnumConst(wireName: r'compensated')
  static const LearnerMembershipHandoverResultDtoStateEnum compensated =
      _$learnerMembershipHandoverResultDtoStateEnum_compensated;

  static Serializer<LearnerMembershipHandoverResultDtoStateEnum>
  get serializer => _$learnerMembershipHandoverResultDtoStateEnumSerializer;

  const LearnerMembershipHandoverResultDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<LearnerMembershipHandoverResultDtoStateEnum> get values =>
      _$learnerMembershipHandoverResultDtoStateEnumValues;
  static LearnerMembershipHandoverResultDtoStateEnum valueOf(String name) =>
      _$learnerMembershipHandoverResultDtoStateEnumValueOf(name);
}

class LearnerMembershipHandoverResultDtoFailedStageEnum extends EnumClass {
  /// The refused or failed stage, if any
  @BuiltValueEnumConst(wireName: r'request')
  static const LearnerMembershipHandoverResultDtoFailedStageEnum request =
      _$learnerMembershipHandoverResultDtoFailedStageEnum_request;

  /// The refused or failed stage, if any
  @BuiltValueEnumConst(wireName: r'source_decision')
  static const LearnerMembershipHandoverResultDtoFailedStageEnum
  sourceDecision =
      _$learnerMembershipHandoverResultDtoFailedStageEnum_sourceDecision;

  /// The refused or failed stage, if any
  @BuiltValueEnumConst(wireName: r'admit')
  static const LearnerMembershipHandoverResultDtoFailedStageEnum admit =
      _$learnerMembershipHandoverResultDtoFailedStageEnum_admit;

  /// The refused or failed stage, if any
  @BuiltValueEnumConst(wireName: r'destination_decision')
  static const LearnerMembershipHandoverResultDtoFailedStageEnum
  destinationDecision =
      _$learnerMembershipHandoverResultDtoFailedStageEnum_destinationDecision;

  /// The refused or failed stage, if any
  @BuiltValueEnumConst(wireName: r'export')
  static const LearnerMembershipHandoverResultDtoFailedStageEnum export_ =
      _$learnerMembershipHandoverResultDtoFailedStageEnum_export_;

  /// The refused or failed stage, if any
  @BuiltValueEnumConst(wireName: r'handover')
  static const LearnerMembershipHandoverResultDtoFailedStageEnum handover =
      _$learnerMembershipHandoverResultDtoFailedStageEnum_handover;

  /// The refused or failed stage, if any
  @BuiltValueEnumConst(wireName: r'source_closure')
  static const LearnerMembershipHandoverResultDtoFailedStageEnum sourceClosure =
      _$learnerMembershipHandoverResultDtoFailedStageEnum_sourceClosure;

  /// The refused or failed stage, if any
  @BuiltValueEnumConst(wireName: r'destination_enrolment')
  static const LearnerMembershipHandoverResultDtoFailedStageEnum
  destinationEnrolment =
      _$learnerMembershipHandoverResultDtoFailedStageEnum_destinationEnrolment;

  /// The refused or failed stage, if any
  @BuiltValueEnumConst(wireName: r'compensation')
  static const LearnerMembershipHandoverResultDtoFailedStageEnum compensation =
      _$learnerMembershipHandoverResultDtoFailedStageEnum_compensation;

  static Serializer<LearnerMembershipHandoverResultDtoFailedStageEnum>
  get serializer =>
      _$learnerMembershipHandoverResultDtoFailedStageEnumSerializer;

  const LearnerMembershipHandoverResultDtoFailedStageEnum._(String name)
    : super(name);

  static BuiltSet<LearnerMembershipHandoverResultDtoFailedStageEnum>
  get values => _$learnerMembershipHandoverResultDtoFailedStageEnumValues;
  static LearnerMembershipHandoverResultDtoFailedStageEnum valueOf(
    String name,
  ) => _$learnerMembershipHandoverResultDtoFailedStageEnumValueOf(name);
}

class LearnerMembershipHandoverResultDtoNextStagesEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'request')
  static const LearnerMembershipHandoverResultDtoNextStagesEnum request =
      _$learnerMembershipHandoverResultDtoNextStagesEnum_request;
  @BuiltValueEnumConst(wireName: r'source_decision')
  static const LearnerMembershipHandoverResultDtoNextStagesEnum sourceDecision =
      _$learnerMembershipHandoverResultDtoNextStagesEnum_sourceDecision;
  @BuiltValueEnumConst(wireName: r'admit')
  static const LearnerMembershipHandoverResultDtoNextStagesEnum admit =
      _$learnerMembershipHandoverResultDtoNextStagesEnum_admit;
  @BuiltValueEnumConst(wireName: r'destination_decision')
  static const LearnerMembershipHandoverResultDtoNextStagesEnum
  destinationDecision =
      _$learnerMembershipHandoverResultDtoNextStagesEnum_destinationDecision;
  @BuiltValueEnumConst(wireName: r'export')
  static const LearnerMembershipHandoverResultDtoNextStagesEnum export_ =
      _$learnerMembershipHandoverResultDtoNextStagesEnum_export_;
  @BuiltValueEnumConst(wireName: r'handover')
  static const LearnerMembershipHandoverResultDtoNextStagesEnum handover =
      _$learnerMembershipHandoverResultDtoNextStagesEnum_handover;
  @BuiltValueEnumConst(wireName: r'source_closure')
  static const LearnerMembershipHandoverResultDtoNextStagesEnum sourceClosure =
      _$learnerMembershipHandoverResultDtoNextStagesEnum_sourceClosure;
  @BuiltValueEnumConst(wireName: r'destination_enrolment')
  static const LearnerMembershipHandoverResultDtoNextStagesEnum
  destinationEnrolment =
      _$learnerMembershipHandoverResultDtoNextStagesEnum_destinationEnrolment;
  @BuiltValueEnumConst(wireName: r'compensation')
  static const LearnerMembershipHandoverResultDtoNextStagesEnum compensation =
      _$learnerMembershipHandoverResultDtoNextStagesEnum_compensation;

  static Serializer<LearnerMembershipHandoverResultDtoNextStagesEnum>
  get serializer =>
      _$learnerMembershipHandoverResultDtoNextStagesEnumSerializer;

  const LearnerMembershipHandoverResultDtoNextStagesEnum._(String name)
    : super(name);

  static BuiltSet<LearnerMembershipHandoverResultDtoNextStagesEnum>
  get values => _$learnerMembershipHandoverResultDtoNextStagesEnumValues;
  static LearnerMembershipHandoverResultDtoNextStagesEnum valueOf(
    String name,
  ) => _$learnerMembershipHandoverResultDtoNextStagesEnumValueOf(name);
}

class LearnerMembershipHandoverResultDtoDestinationAccessEnum
    extends EnumClass {
  /// This feature never grants destination learner access
  @BuiltValueEnumConst(wireName: r'none')
  static const LearnerMembershipHandoverResultDtoDestinationAccessEnum none =
      _$learnerMembershipHandoverResultDtoDestinationAccessEnum_none;

  static Serializer<LearnerMembershipHandoverResultDtoDestinationAccessEnum>
  get serializer =>
      _$learnerMembershipHandoverResultDtoDestinationAccessEnumSerializer;

  const LearnerMembershipHandoverResultDtoDestinationAccessEnum._(String name)
    : super(name);

  static BuiltSet<LearnerMembershipHandoverResultDtoDestinationAccessEnum>
  get values => _$learnerMembershipHandoverResultDtoDestinationAccessEnumValues;
  static LearnerMembershipHandoverResultDtoDestinationAccessEnum valueOf(
    String name,
  ) => _$learnerMembershipHandoverResultDtoDestinationAccessEnumValueOf(name);
}
