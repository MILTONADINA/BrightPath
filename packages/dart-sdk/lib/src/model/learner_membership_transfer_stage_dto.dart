//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'learner_membership_transfer_stage_dto.g.dart';

/// LearnerMembershipTransferStageDto
///
/// Properties:
/// * [stage]
/// * [outcome]
/// * [fromState]
/// * [toState]
/// * [createdAt]
@BuiltValue()
abstract class LearnerMembershipTransferStageDto
    implements
        Built<
          LearnerMembershipTransferStageDto,
          LearnerMembershipTransferStageDtoBuilder
        > {
  @BuiltValueField(wireName: r'stage')
  LearnerMembershipTransferStageDtoStageEnum get stage;
  // enum stageEnum {  request,  source_decision,  admit,  destination_decision,  export,  handover,  source_closure,  destination_enrolment,  compensation,  };

  @BuiltValueField(wireName: r'outcome')
  String get outcome;

  @BuiltValueField(wireName: r'from_state')
  LearnerMembershipTransferStageDtoFromStateEnum get fromState;
  // enum fromStateEnum {  requested,  source_approved,  source_refused,  staged,  reconciliation_open,  destination_accepted,  destination_rejected,  packet_issued,  handed_over,  source_closed,  destination_failed,  completed,  compensated,  };

  @BuiltValueField(wireName: r'to_state')
  LearnerMembershipTransferStageDtoToStateEnum get toState;
  // enum toStateEnum {  requested,  source_approved,  source_refused,  staged,  reconciliation_open,  destination_accepted,  destination_rejected,  packet_issued,  handed_over,  source_closed,  destination_failed,  completed,  compensated,  };

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  LearnerMembershipTransferStageDto._();

  factory LearnerMembershipTransferStageDto([
    void updates(LearnerMembershipTransferStageDtoBuilder b),
  ]) = _$LearnerMembershipTransferStageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LearnerMembershipTransferStageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LearnerMembershipTransferStageDto> get serializer =>
      _$LearnerMembershipTransferStageDtoSerializer();
}

class _$LearnerMembershipTransferStageDtoSerializer
    implements PrimitiveSerializer<LearnerMembershipTransferStageDto> {
  @override
  final Iterable<Type> types = const [
    LearnerMembershipTransferStageDto,
    _$LearnerMembershipTransferStageDto,
  ];

  @override
  final String wireName = r'LearnerMembershipTransferStageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LearnerMembershipTransferStageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'stage';
    yield serializers.serialize(
      object.stage,
      specifiedType: const FullType(LearnerMembershipTransferStageDtoStageEnum),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(String),
    );
    yield r'from_state';
    yield serializers.serialize(
      object.fromState,
      specifiedType: const FullType(
        LearnerMembershipTransferStageDtoFromStateEnum,
      ),
    );
    yield r'to_state';
    yield serializers.serialize(
      object.toState,
      specifiedType: const FullType(
        LearnerMembershipTransferStageDtoToStateEnum,
      ),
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
    LearnerMembershipTransferStageDto object, {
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
    required LearnerMembershipTransferStageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'stage':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LearnerMembershipTransferStageDtoStageEnum,
                    ),
                  )
                  as LearnerMembershipTransferStageDtoStageEnum;
          result.stage = valueDes;
          break;
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.outcome = valueDes;
          break;
        case r'from_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LearnerMembershipTransferStageDtoFromStateEnum,
                    ),
                  )
                  as LearnerMembershipTransferStageDtoFromStateEnum;
          result.fromState = valueDes;
          break;
        case r'to_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LearnerMembershipTransferStageDtoToStateEnum,
                    ),
                  )
                  as LearnerMembershipTransferStageDtoToStateEnum;
          result.toState = valueDes;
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
  LearnerMembershipTransferStageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LearnerMembershipTransferStageDtoBuilder();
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

class LearnerMembershipTransferStageDtoStageEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'request')
  static const LearnerMembershipTransferStageDtoStageEnum request =
      _$learnerMembershipTransferStageDtoStageEnum_request;
  @BuiltValueEnumConst(wireName: r'source_decision')
  static const LearnerMembershipTransferStageDtoStageEnum sourceDecision =
      _$learnerMembershipTransferStageDtoStageEnum_sourceDecision;
  @BuiltValueEnumConst(wireName: r'admit')
  static const LearnerMembershipTransferStageDtoStageEnum admit =
      _$learnerMembershipTransferStageDtoStageEnum_admit;
  @BuiltValueEnumConst(wireName: r'destination_decision')
  static const LearnerMembershipTransferStageDtoStageEnum destinationDecision =
      _$learnerMembershipTransferStageDtoStageEnum_destinationDecision;
  @BuiltValueEnumConst(wireName: r'export')
  static const LearnerMembershipTransferStageDtoStageEnum export_ =
      _$learnerMembershipTransferStageDtoStageEnum_export_;
  @BuiltValueEnumConst(wireName: r'handover')
  static const LearnerMembershipTransferStageDtoStageEnum handover =
      _$learnerMembershipTransferStageDtoStageEnum_handover;
  @BuiltValueEnumConst(wireName: r'source_closure')
  static const LearnerMembershipTransferStageDtoStageEnum sourceClosure =
      _$learnerMembershipTransferStageDtoStageEnum_sourceClosure;
  @BuiltValueEnumConst(wireName: r'destination_enrolment')
  static const LearnerMembershipTransferStageDtoStageEnum destinationEnrolment =
      _$learnerMembershipTransferStageDtoStageEnum_destinationEnrolment;
  @BuiltValueEnumConst(wireName: r'compensation')
  static const LearnerMembershipTransferStageDtoStageEnum compensation =
      _$learnerMembershipTransferStageDtoStageEnum_compensation;

  static Serializer<LearnerMembershipTransferStageDtoStageEnum>
  get serializer => _$learnerMembershipTransferStageDtoStageEnumSerializer;

  const LearnerMembershipTransferStageDtoStageEnum._(String name) : super(name);

  static BuiltSet<LearnerMembershipTransferStageDtoStageEnum> get values =>
      _$learnerMembershipTransferStageDtoStageEnumValues;
  static LearnerMembershipTransferStageDtoStageEnum valueOf(String name) =>
      _$learnerMembershipTransferStageDtoStageEnumValueOf(name);
}

class LearnerMembershipTransferStageDtoFromStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'requested')
  static const LearnerMembershipTransferStageDtoFromStateEnum requested =
      _$learnerMembershipTransferStageDtoFromStateEnum_requested;
  @BuiltValueEnumConst(wireName: r'source_approved')
  static const LearnerMembershipTransferStageDtoFromStateEnum sourceApproved =
      _$learnerMembershipTransferStageDtoFromStateEnum_sourceApproved;
  @BuiltValueEnumConst(wireName: r'source_refused')
  static const LearnerMembershipTransferStageDtoFromStateEnum sourceRefused =
      _$learnerMembershipTransferStageDtoFromStateEnum_sourceRefused;
  @BuiltValueEnumConst(wireName: r'staged')
  static const LearnerMembershipTransferStageDtoFromStateEnum staged =
      _$learnerMembershipTransferStageDtoFromStateEnum_staged;
  @BuiltValueEnumConst(wireName: r'reconciliation_open')
  static const LearnerMembershipTransferStageDtoFromStateEnum
  reconciliationOpen =
      _$learnerMembershipTransferStageDtoFromStateEnum_reconciliationOpen;
  @BuiltValueEnumConst(wireName: r'destination_accepted')
  static const LearnerMembershipTransferStageDtoFromStateEnum
  destinationAccepted =
      _$learnerMembershipTransferStageDtoFromStateEnum_destinationAccepted;
  @BuiltValueEnumConst(wireName: r'destination_rejected')
  static const LearnerMembershipTransferStageDtoFromStateEnum
  destinationRejected =
      _$learnerMembershipTransferStageDtoFromStateEnum_destinationRejected;
  @BuiltValueEnumConst(wireName: r'packet_issued')
  static const LearnerMembershipTransferStageDtoFromStateEnum packetIssued =
      _$learnerMembershipTransferStageDtoFromStateEnum_packetIssued;
  @BuiltValueEnumConst(wireName: r'handed_over')
  static const LearnerMembershipTransferStageDtoFromStateEnum handedOver =
      _$learnerMembershipTransferStageDtoFromStateEnum_handedOver;
  @BuiltValueEnumConst(wireName: r'source_closed')
  static const LearnerMembershipTransferStageDtoFromStateEnum sourceClosed =
      _$learnerMembershipTransferStageDtoFromStateEnum_sourceClosed;
  @BuiltValueEnumConst(wireName: r'destination_failed')
  static const LearnerMembershipTransferStageDtoFromStateEnum
  destinationFailed =
      _$learnerMembershipTransferStageDtoFromStateEnum_destinationFailed;
  @BuiltValueEnumConst(wireName: r'completed')
  static const LearnerMembershipTransferStageDtoFromStateEnum completed =
      _$learnerMembershipTransferStageDtoFromStateEnum_completed;
  @BuiltValueEnumConst(wireName: r'compensated')
  static const LearnerMembershipTransferStageDtoFromStateEnum compensated =
      _$learnerMembershipTransferStageDtoFromStateEnum_compensated;

  static Serializer<LearnerMembershipTransferStageDtoFromStateEnum>
  get serializer => _$learnerMembershipTransferStageDtoFromStateEnumSerializer;

  const LearnerMembershipTransferStageDtoFromStateEnum._(String name)
    : super(name);

  static BuiltSet<LearnerMembershipTransferStageDtoFromStateEnum> get values =>
      _$learnerMembershipTransferStageDtoFromStateEnumValues;
  static LearnerMembershipTransferStageDtoFromStateEnum valueOf(String name) =>
      _$learnerMembershipTransferStageDtoFromStateEnumValueOf(name);
}

class LearnerMembershipTransferStageDtoToStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'requested')
  static const LearnerMembershipTransferStageDtoToStateEnum requested =
      _$learnerMembershipTransferStageDtoToStateEnum_requested;
  @BuiltValueEnumConst(wireName: r'source_approved')
  static const LearnerMembershipTransferStageDtoToStateEnum sourceApproved =
      _$learnerMembershipTransferStageDtoToStateEnum_sourceApproved;
  @BuiltValueEnumConst(wireName: r'source_refused')
  static const LearnerMembershipTransferStageDtoToStateEnum sourceRefused =
      _$learnerMembershipTransferStageDtoToStateEnum_sourceRefused;
  @BuiltValueEnumConst(wireName: r'staged')
  static const LearnerMembershipTransferStageDtoToStateEnum staged =
      _$learnerMembershipTransferStageDtoToStateEnum_staged;
  @BuiltValueEnumConst(wireName: r'reconciliation_open')
  static const LearnerMembershipTransferStageDtoToStateEnum reconciliationOpen =
      _$learnerMembershipTransferStageDtoToStateEnum_reconciliationOpen;
  @BuiltValueEnumConst(wireName: r'destination_accepted')
  static const LearnerMembershipTransferStageDtoToStateEnum
  destinationAccepted =
      _$learnerMembershipTransferStageDtoToStateEnum_destinationAccepted;
  @BuiltValueEnumConst(wireName: r'destination_rejected')
  static const LearnerMembershipTransferStageDtoToStateEnum
  destinationRejected =
      _$learnerMembershipTransferStageDtoToStateEnum_destinationRejected;
  @BuiltValueEnumConst(wireName: r'packet_issued')
  static const LearnerMembershipTransferStageDtoToStateEnum packetIssued =
      _$learnerMembershipTransferStageDtoToStateEnum_packetIssued;
  @BuiltValueEnumConst(wireName: r'handed_over')
  static const LearnerMembershipTransferStageDtoToStateEnum handedOver =
      _$learnerMembershipTransferStageDtoToStateEnum_handedOver;
  @BuiltValueEnumConst(wireName: r'source_closed')
  static const LearnerMembershipTransferStageDtoToStateEnum sourceClosed =
      _$learnerMembershipTransferStageDtoToStateEnum_sourceClosed;
  @BuiltValueEnumConst(wireName: r'destination_failed')
  static const LearnerMembershipTransferStageDtoToStateEnum destinationFailed =
      _$learnerMembershipTransferStageDtoToStateEnum_destinationFailed;
  @BuiltValueEnumConst(wireName: r'completed')
  static const LearnerMembershipTransferStageDtoToStateEnum completed =
      _$learnerMembershipTransferStageDtoToStateEnum_completed;
  @BuiltValueEnumConst(wireName: r'compensated')
  static const LearnerMembershipTransferStageDtoToStateEnum compensated =
      _$learnerMembershipTransferStageDtoToStateEnum_compensated;

  static Serializer<LearnerMembershipTransferStageDtoToStateEnum>
  get serializer => _$learnerMembershipTransferStageDtoToStateEnumSerializer;

  const LearnerMembershipTransferStageDtoToStateEnum._(String name)
    : super(name);

  static BuiltSet<LearnerMembershipTransferStageDtoToStateEnum> get values =>
      _$learnerMembershipTransferStageDtoToStateEnumValues;
  static LearnerMembershipTransferStageDtoToStateEnum valueOf(String name) =>
      _$learnerMembershipTransferStageDtoToStateEnumValueOf(name);
}
