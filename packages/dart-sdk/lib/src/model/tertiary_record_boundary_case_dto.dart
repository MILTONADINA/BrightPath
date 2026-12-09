//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_record_boundary_case_dto.g.dart';

/// TertiaryRecordBoundaryCaseDto
///
/// Properties:
/// * [intentId]
/// * [operation] - Operation label the case protects
/// * [caseName]
/// * [passed]
/// * [expectedResult]
/// * [safeSignal]
/// * [containment]
/// * [recovery]
/// * [evidenceRef] - Independent evidence; a rendered view is never proof
@BuiltValue()
abstract class TertiaryRecordBoundaryCaseDto
    implements
        Built<
          TertiaryRecordBoundaryCaseDto,
          TertiaryRecordBoundaryCaseDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Operation label the case protects
  @BuiltValueField(wireName: r'operation')
  String get operation;

  @BuiltValueField(wireName: r'case_name')
  TertiaryRecordBoundaryCaseDtoCaseNameEnum get caseName;
  // enum caseNameEnum {  wrong_tenant,  wrong_school,  wrong_learner,  wrong_offering,  stale_catalogue_or_policy,  invalid_waiver_or_appeal_authority,  same_key_different_payload,  last_seat_and_waitlist_race,  add_drop_swap_interruption,  room_staff_cohort_reservation_race,  cancelled_or_corrected_session_during_projection,  zero_or_incomplete_denominator,  offline_queue_exhaustion,  schema_or_key_interruption,  device_loss,  duplicate_or_conflicting_roster_replay,  provider_or_evidence_outage,  };

  @BuiltValueField(wireName: r'passed')
  bool get passed;

  @BuiltValueField(wireName: r'expected_result')
  String get expectedResult;

  @BuiltValueField(wireName: r'safe_signal')
  String get safeSignal;

  @BuiltValueField(wireName: r'containment')
  String get containment;

  @BuiltValueField(wireName: r'recovery')
  String get recovery;

  /// Independent evidence; a rendered view is never proof
  @BuiltValueField(wireName: r'evidence_ref')
  String get evidenceRef;

  TertiaryRecordBoundaryCaseDto._();

  factory TertiaryRecordBoundaryCaseDto([
    void updates(TertiaryRecordBoundaryCaseDtoBuilder b),
  ]) = _$TertiaryRecordBoundaryCaseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryRecordBoundaryCaseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryRecordBoundaryCaseDto> get serializer =>
      _$TertiaryRecordBoundaryCaseDtoSerializer();
}

class _$TertiaryRecordBoundaryCaseDtoSerializer
    implements PrimitiveSerializer<TertiaryRecordBoundaryCaseDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryRecordBoundaryCaseDto,
    _$TertiaryRecordBoundaryCaseDto,
  ];

  @override
  final String wireName = r'TertiaryRecordBoundaryCaseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryRecordBoundaryCaseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'operation';
    yield serializers.serialize(
      object.operation,
      specifiedType: const FullType(String),
    );
    yield r'case_name';
    yield serializers.serialize(
      object.caseName,
      specifiedType: const FullType(TertiaryRecordBoundaryCaseDtoCaseNameEnum),
    );
    yield r'passed';
    yield serializers.serialize(
      object.passed,
      specifiedType: const FullType(bool),
    );
    yield r'expected_result';
    yield serializers.serialize(
      object.expectedResult,
      specifiedType: const FullType(String),
    );
    yield r'safe_signal';
    yield serializers.serialize(
      object.safeSignal,
      specifiedType: const FullType(String),
    );
    yield r'containment';
    yield serializers.serialize(
      object.containment,
      specifiedType: const FullType(String),
    );
    yield r'recovery';
    yield serializers.serialize(
      object.recovery,
      specifiedType: const FullType(String),
    );
    yield r'evidence_ref';
    yield serializers.serialize(
      object.evidenceRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryRecordBoundaryCaseDto object, {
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
    required TertiaryRecordBoundaryCaseDtoBuilder result,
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
        case r'operation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.operation = valueDes;
          break;
        case r'case_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryRecordBoundaryCaseDtoCaseNameEnum,
                    ),
                  )
                  as TertiaryRecordBoundaryCaseDtoCaseNameEnum;
          result.caseName = valueDes;
          break;
        case r'passed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.passed = valueDes;
          break;
        case r'expected_result':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.expectedResult = valueDes;
          break;
        case r'safe_signal':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.safeSignal = valueDes;
          break;
        case r'containment':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.containment = valueDes;
          break;
        case r'recovery':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recovery = valueDes;
          break;
        case r'evidence_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryRecordBoundaryCaseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryRecordBoundaryCaseDtoBuilder();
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

class TertiaryRecordBoundaryCaseDtoCaseNameEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'wrong_tenant')
  static const TertiaryRecordBoundaryCaseDtoCaseNameEnum wrongTenant =
      _$tertiaryRecordBoundaryCaseDtoCaseNameEnum_wrongTenant;
  @BuiltValueEnumConst(wireName: r'wrong_school')
  static const TertiaryRecordBoundaryCaseDtoCaseNameEnum wrongSchool =
      _$tertiaryRecordBoundaryCaseDtoCaseNameEnum_wrongSchool;
  @BuiltValueEnumConst(wireName: r'wrong_learner')
  static const TertiaryRecordBoundaryCaseDtoCaseNameEnum wrongLearner =
      _$tertiaryRecordBoundaryCaseDtoCaseNameEnum_wrongLearner;
  @BuiltValueEnumConst(wireName: r'wrong_offering')
  static const TertiaryRecordBoundaryCaseDtoCaseNameEnum wrongOffering =
      _$tertiaryRecordBoundaryCaseDtoCaseNameEnum_wrongOffering;
  @BuiltValueEnumConst(wireName: r'stale_catalogue_or_policy')
  static const TertiaryRecordBoundaryCaseDtoCaseNameEnum
  staleCatalogueOrPolicy =
      _$tertiaryRecordBoundaryCaseDtoCaseNameEnum_staleCatalogueOrPolicy;
  @BuiltValueEnumConst(wireName: r'invalid_waiver_or_appeal_authority')
  static const TertiaryRecordBoundaryCaseDtoCaseNameEnum
  invalidWaiverOrAppealAuthority =
      _$tertiaryRecordBoundaryCaseDtoCaseNameEnum_invalidWaiverOrAppealAuthority;
  @BuiltValueEnumConst(wireName: r'same_key_different_payload')
  static const TertiaryRecordBoundaryCaseDtoCaseNameEnum
  sameKeyDifferentPayload =
      _$tertiaryRecordBoundaryCaseDtoCaseNameEnum_sameKeyDifferentPayload;
  @BuiltValueEnumConst(wireName: r'last_seat_and_waitlist_race')
  static const TertiaryRecordBoundaryCaseDtoCaseNameEnum
  lastSeatAndWaitlistRace =
      _$tertiaryRecordBoundaryCaseDtoCaseNameEnum_lastSeatAndWaitlistRace;
  @BuiltValueEnumConst(wireName: r'add_drop_swap_interruption')
  static const TertiaryRecordBoundaryCaseDtoCaseNameEnum
  addDropSwapInterruption =
      _$tertiaryRecordBoundaryCaseDtoCaseNameEnum_addDropSwapInterruption;
  @BuiltValueEnumConst(wireName: r'room_staff_cohort_reservation_race')
  static const TertiaryRecordBoundaryCaseDtoCaseNameEnum
  roomStaffCohortReservationRace =
      _$tertiaryRecordBoundaryCaseDtoCaseNameEnum_roomStaffCohortReservationRace;
  @BuiltValueEnumConst(
    wireName: r'cancelled_or_corrected_session_during_projection',
  )
  static const TertiaryRecordBoundaryCaseDtoCaseNameEnum
  cancelledOrCorrectedSessionDuringProjection =
      _$tertiaryRecordBoundaryCaseDtoCaseNameEnum_cancelledOrCorrectedSessionDuringProjection;
  @BuiltValueEnumConst(wireName: r'zero_or_incomplete_denominator')
  static const TertiaryRecordBoundaryCaseDtoCaseNameEnum
  zeroOrIncompleteDenominator =
      _$tertiaryRecordBoundaryCaseDtoCaseNameEnum_zeroOrIncompleteDenominator;
  @BuiltValueEnumConst(wireName: r'offline_queue_exhaustion')
  static const TertiaryRecordBoundaryCaseDtoCaseNameEnum
  offlineQueueExhaustion =
      _$tertiaryRecordBoundaryCaseDtoCaseNameEnum_offlineQueueExhaustion;
  @BuiltValueEnumConst(wireName: r'schema_or_key_interruption')
  static const TertiaryRecordBoundaryCaseDtoCaseNameEnum
  schemaOrKeyInterruption =
      _$tertiaryRecordBoundaryCaseDtoCaseNameEnum_schemaOrKeyInterruption;
  @BuiltValueEnumConst(wireName: r'device_loss')
  static const TertiaryRecordBoundaryCaseDtoCaseNameEnum deviceLoss =
      _$tertiaryRecordBoundaryCaseDtoCaseNameEnum_deviceLoss;
  @BuiltValueEnumConst(wireName: r'duplicate_or_conflicting_roster_replay')
  static const TertiaryRecordBoundaryCaseDtoCaseNameEnum
  duplicateOrConflictingRosterReplay =
      _$tertiaryRecordBoundaryCaseDtoCaseNameEnum_duplicateOrConflictingRosterReplay;
  @BuiltValueEnumConst(wireName: r'provider_or_evidence_outage')
  static const TertiaryRecordBoundaryCaseDtoCaseNameEnum
  providerOrEvidenceOutage =
      _$tertiaryRecordBoundaryCaseDtoCaseNameEnum_providerOrEvidenceOutage;

  static Serializer<TertiaryRecordBoundaryCaseDtoCaseNameEnum> get serializer =>
      _$tertiaryRecordBoundaryCaseDtoCaseNameEnumSerializer;

  const TertiaryRecordBoundaryCaseDtoCaseNameEnum._(String name) : super(name);

  static BuiltSet<TertiaryRecordBoundaryCaseDtoCaseNameEnum> get values =>
      _$tertiaryRecordBoundaryCaseDtoCaseNameEnumValues;
  static TertiaryRecordBoundaryCaseDtoCaseNameEnum valueOf(String name) =>
      _$tertiaryRecordBoundaryCaseDtoCaseNameEnumValueOf(name);
}
