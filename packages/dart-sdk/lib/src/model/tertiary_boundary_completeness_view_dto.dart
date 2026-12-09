//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_boundary_completeness_view_dto.g.dart';

/// TertiaryBoundaryCompletenessViewDto
///
/// Properties:
/// * [operation]
/// * [complete]
/// * [missing]
@BuiltValue()
abstract class TertiaryBoundaryCompletenessViewDto
    implements
        Built<
          TertiaryBoundaryCompletenessViewDto,
          TertiaryBoundaryCompletenessViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'operation')
  String get operation;

  @BuiltValueField(wireName: r'complete')
  bool get complete;

  @BuiltValueField(wireName: r'missing')
  BuiltList<TertiaryBoundaryCompletenessViewDtoMissingEnum> get missing;
  // enum missingEnum {  wrong_tenant,  wrong_school,  wrong_learner,  wrong_offering,  stale_catalogue_or_policy,  invalid_waiver_or_appeal_authority,  same_key_different_payload,  last_seat_and_waitlist_race,  add_drop_swap_interruption,  room_staff_cohort_reservation_race,  cancelled_or_corrected_session_during_projection,  zero_or_incomplete_denominator,  offline_queue_exhaustion,  schema_or_key_interruption,  device_loss,  duplicate_or_conflicting_roster_replay,  provider_or_evidence_outage,  };

  TertiaryBoundaryCompletenessViewDto._();

  factory TertiaryBoundaryCompletenessViewDto([
    void updates(TertiaryBoundaryCompletenessViewDtoBuilder b),
  ]) = _$TertiaryBoundaryCompletenessViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryBoundaryCompletenessViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryBoundaryCompletenessViewDto> get serializer =>
      _$TertiaryBoundaryCompletenessViewDtoSerializer();
}

class _$TertiaryBoundaryCompletenessViewDtoSerializer
    implements PrimitiveSerializer<TertiaryBoundaryCompletenessViewDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryBoundaryCompletenessViewDto,
    _$TertiaryBoundaryCompletenessViewDto,
  ];

  @override
  final String wireName = r'TertiaryBoundaryCompletenessViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryBoundaryCompletenessViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'operation';
    yield serializers.serialize(
      object.operation,
      specifiedType: const FullType(String),
    );
    yield r'complete';
    yield serializers.serialize(
      object.complete,
      specifiedType: const FullType(bool),
    );
    yield r'missing';
    yield serializers.serialize(
      object.missing,
      specifiedType: const FullType(BuiltList, [
        FullType(TertiaryBoundaryCompletenessViewDtoMissingEnum),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryBoundaryCompletenessViewDto object, {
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
    required TertiaryBoundaryCompletenessViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'operation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.operation = valueDes;
          break;
        case r'complete':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.complete = valueDes;
          break;
        case r'missing':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TertiaryBoundaryCompletenessViewDtoMissingEnum),
                    ]),
                  )
                  as BuiltList<TertiaryBoundaryCompletenessViewDtoMissingEnum>;
          result.missing.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryBoundaryCompletenessViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryBoundaryCompletenessViewDtoBuilder();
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

class TertiaryBoundaryCompletenessViewDtoMissingEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'wrong_tenant')
  static const TertiaryBoundaryCompletenessViewDtoMissingEnum wrongTenant =
      _$tertiaryBoundaryCompletenessViewDtoMissingEnum_wrongTenant;
  @BuiltValueEnumConst(wireName: r'wrong_school')
  static const TertiaryBoundaryCompletenessViewDtoMissingEnum wrongSchool =
      _$tertiaryBoundaryCompletenessViewDtoMissingEnum_wrongSchool;
  @BuiltValueEnumConst(wireName: r'wrong_learner')
  static const TertiaryBoundaryCompletenessViewDtoMissingEnum wrongLearner =
      _$tertiaryBoundaryCompletenessViewDtoMissingEnum_wrongLearner;
  @BuiltValueEnumConst(wireName: r'wrong_offering')
  static const TertiaryBoundaryCompletenessViewDtoMissingEnum wrongOffering =
      _$tertiaryBoundaryCompletenessViewDtoMissingEnum_wrongOffering;
  @BuiltValueEnumConst(wireName: r'stale_catalogue_or_policy')
  static const TertiaryBoundaryCompletenessViewDtoMissingEnum
  staleCatalogueOrPolicy =
      _$tertiaryBoundaryCompletenessViewDtoMissingEnum_staleCatalogueOrPolicy;
  @BuiltValueEnumConst(wireName: r'invalid_waiver_or_appeal_authority')
  static const TertiaryBoundaryCompletenessViewDtoMissingEnum
  invalidWaiverOrAppealAuthority =
      _$tertiaryBoundaryCompletenessViewDtoMissingEnum_invalidWaiverOrAppealAuthority;
  @BuiltValueEnumConst(wireName: r'same_key_different_payload')
  static const TertiaryBoundaryCompletenessViewDtoMissingEnum
  sameKeyDifferentPayload =
      _$tertiaryBoundaryCompletenessViewDtoMissingEnum_sameKeyDifferentPayload;
  @BuiltValueEnumConst(wireName: r'last_seat_and_waitlist_race')
  static const TertiaryBoundaryCompletenessViewDtoMissingEnum
  lastSeatAndWaitlistRace =
      _$tertiaryBoundaryCompletenessViewDtoMissingEnum_lastSeatAndWaitlistRace;
  @BuiltValueEnumConst(wireName: r'add_drop_swap_interruption')
  static const TertiaryBoundaryCompletenessViewDtoMissingEnum
  addDropSwapInterruption =
      _$tertiaryBoundaryCompletenessViewDtoMissingEnum_addDropSwapInterruption;
  @BuiltValueEnumConst(wireName: r'room_staff_cohort_reservation_race')
  static const TertiaryBoundaryCompletenessViewDtoMissingEnum
  roomStaffCohortReservationRace =
      _$tertiaryBoundaryCompletenessViewDtoMissingEnum_roomStaffCohortReservationRace;
  @BuiltValueEnumConst(
    wireName: r'cancelled_or_corrected_session_during_projection',
  )
  static const TertiaryBoundaryCompletenessViewDtoMissingEnum
  cancelledOrCorrectedSessionDuringProjection =
      _$tertiaryBoundaryCompletenessViewDtoMissingEnum_cancelledOrCorrectedSessionDuringProjection;
  @BuiltValueEnumConst(wireName: r'zero_or_incomplete_denominator')
  static const TertiaryBoundaryCompletenessViewDtoMissingEnum
  zeroOrIncompleteDenominator =
      _$tertiaryBoundaryCompletenessViewDtoMissingEnum_zeroOrIncompleteDenominator;
  @BuiltValueEnumConst(wireName: r'offline_queue_exhaustion')
  static const TertiaryBoundaryCompletenessViewDtoMissingEnum
  offlineQueueExhaustion =
      _$tertiaryBoundaryCompletenessViewDtoMissingEnum_offlineQueueExhaustion;
  @BuiltValueEnumConst(wireName: r'schema_or_key_interruption')
  static const TertiaryBoundaryCompletenessViewDtoMissingEnum
  schemaOrKeyInterruption =
      _$tertiaryBoundaryCompletenessViewDtoMissingEnum_schemaOrKeyInterruption;
  @BuiltValueEnumConst(wireName: r'device_loss')
  static const TertiaryBoundaryCompletenessViewDtoMissingEnum deviceLoss =
      _$tertiaryBoundaryCompletenessViewDtoMissingEnum_deviceLoss;
  @BuiltValueEnumConst(wireName: r'duplicate_or_conflicting_roster_replay')
  static const TertiaryBoundaryCompletenessViewDtoMissingEnum
  duplicateOrConflictingRosterReplay =
      _$tertiaryBoundaryCompletenessViewDtoMissingEnum_duplicateOrConflictingRosterReplay;
  @BuiltValueEnumConst(wireName: r'provider_or_evidence_outage')
  static const TertiaryBoundaryCompletenessViewDtoMissingEnum
  providerOrEvidenceOutage =
      _$tertiaryBoundaryCompletenessViewDtoMissingEnum_providerOrEvidenceOutage;

  static Serializer<TertiaryBoundaryCompletenessViewDtoMissingEnum>
  get serializer => _$tertiaryBoundaryCompletenessViewDtoMissingEnumSerializer;

  const TertiaryBoundaryCompletenessViewDtoMissingEnum._(String name)
    : super(name);

  static BuiltSet<TertiaryBoundaryCompletenessViewDtoMissingEnum> get values =>
      _$tertiaryBoundaryCompletenessViewDtoMissingEnumValues;
  static TertiaryBoundaryCompletenessViewDtoMissingEnum valueOf(String name) =>
      _$tertiaryBoundaryCompletenessViewDtoMissingEnumValueOf(name);
}
