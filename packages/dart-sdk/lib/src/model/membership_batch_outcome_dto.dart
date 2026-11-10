//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'membership_batch_outcome_dto.g.dart';

/// MembershipBatchOutcomeDto
///
/// Properties:
/// * [row] - Zero-based index of the item in the request
/// * [intentId] - The intent id the client sent
/// * [outcome] - created: membership written now. already_recorded: intent committed earlier with the same membership (restart). already_member: the learner already holds a live membership in this section and period. refused: not written; see reason
/// * [enrollmentId] - Membership id when created, already_recorded or already_member
/// * [reason] - Why the membership was refused
@BuiltValue()
abstract class MembershipBatchOutcomeDto
    implements
        Built<MembershipBatchOutcomeDto, MembershipBatchOutcomeDtoBuilder> {
  /// Zero-based index of the item in the request
  @BuiltValueField(wireName: r'row')
  num get row;

  /// The intent id the client sent
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// created: membership written now. already_recorded: intent committed earlier with the same membership (restart). already_member: the learner already holds a live membership in this section and period. refused: not written; see reason
  @BuiltValueField(wireName: r'outcome')
  MembershipBatchOutcomeDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  created,  already_recorded,  already_member,  refused,  };

  /// Membership id when created, already_recorded or already_member
  @BuiltValueField(wireName: r'enrollment_id')
  String? get enrollmentId;

  /// Why the membership was refused
  @BuiltValueField(wireName: r'reason')
  MembershipBatchOutcomeDtoReasonEnum? get reason;
  // enum reasonEnum {  intent_conflict,  learner_not_found,  learner_status_not_permitted,  period_not_found,  period_closed,  section_not_found,  section_not_in_period,  section_full,  active_in_other_section,  };

  MembershipBatchOutcomeDto._();

  factory MembershipBatchOutcomeDto([
    void updates(MembershipBatchOutcomeDtoBuilder b),
  ]) = _$MembershipBatchOutcomeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(MembershipBatchOutcomeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<MembershipBatchOutcomeDto> get serializer =>
      _$MembershipBatchOutcomeDtoSerializer();
}

class _$MembershipBatchOutcomeDtoSerializer
    implements PrimitiveSerializer<MembershipBatchOutcomeDto> {
  @override
  final Iterable<Type> types = const [
    MembershipBatchOutcomeDto,
    _$MembershipBatchOutcomeDto,
  ];

  @override
  final String wireName = r'MembershipBatchOutcomeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    MembershipBatchOutcomeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'row';
    yield serializers.serialize(object.row, specifiedType: const FullType(num));
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(MembershipBatchOutcomeDtoOutcomeEnum),
    );
    if (object.enrollmentId != null) {
      yield r'enrollment_id';
      yield serializers.serialize(
        object.enrollmentId,
        specifiedType: const FullType(String),
      );
    }
    if (object.reason != null) {
      yield r'reason';
      yield serializers.serialize(
        object.reason,
        specifiedType: const FullType(MembershipBatchOutcomeDtoReasonEnum),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    MembershipBatchOutcomeDto object, {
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
    required MembershipBatchOutcomeDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'row':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.row = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'outcome':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(MembershipBatchOutcomeDtoOutcomeEnum),
          ) as MembershipBatchOutcomeDtoOutcomeEnum;
          result.outcome = valueDes;
          break;
        case r'enrollment_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.enrollmentId = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(MembershipBatchOutcomeDtoReasonEnum),
          ) as MembershipBatchOutcomeDtoReasonEnum;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  MembershipBatchOutcomeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = MembershipBatchOutcomeDtoBuilder();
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

class MembershipBatchOutcomeDtoOutcomeEnum extends EnumClass {
  /// created: membership written now. already_recorded: intent committed earlier with the same membership (restart). already_member: the learner already holds a live membership in this section and period. refused: not written; see reason
  @BuiltValueEnumConst(wireName: r'created')
  static const MembershipBatchOutcomeDtoOutcomeEnum created =
      _$membershipBatchOutcomeDtoOutcomeEnum_created;

  /// created: membership written now. already_recorded: intent committed earlier with the same membership (restart). already_member: the learner already holds a live membership in this section and period. refused: not written; see reason
  @BuiltValueEnumConst(wireName: r'already_recorded')
  static const MembershipBatchOutcomeDtoOutcomeEnum alreadyRecorded =
      _$membershipBatchOutcomeDtoOutcomeEnum_alreadyRecorded;

  /// created: membership written now. already_recorded: intent committed earlier with the same membership (restart). already_member: the learner already holds a live membership in this section and period. refused: not written; see reason
  @BuiltValueEnumConst(wireName: r'already_member')
  static const MembershipBatchOutcomeDtoOutcomeEnum alreadyMember =
      _$membershipBatchOutcomeDtoOutcomeEnum_alreadyMember;

  /// created: membership written now. already_recorded: intent committed earlier with the same membership (restart). already_member: the learner already holds a live membership in this section and period. refused: not written; see reason
  @BuiltValueEnumConst(wireName: r'refused')
  static const MembershipBatchOutcomeDtoOutcomeEnum refused =
      _$membershipBatchOutcomeDtoOutcomeEnum_refused;

  static Serializer<MembershipBatchOutcomeDtoOutcomeEnum> get serializer =>
      _$membershipBatchOutcomeDtoOutcomeEnumSerializer;

  const MembershipBatchOutcomeDtoOutcomeEnum._(String name) : super(name);

  static BuiltSet<MembershipBatchOutcomeDtoOutcomeEnum> get values =>
      _$membershipBatchOutcomeDtoOutcomeEnumValues;
  static MembershipBatchOutcomeDtoOutcomeEnum valueOf(String name) =>
      _$membershipBatchOutcomeDtoOutcomeEnumValueOf(name);
}

class MembershipBatchOutcomeDtoReasonEnum extends EnumClass {
  /// Why the membership was refused
  @BuiltValueEnumConst(wireName: r'intent_conflict')
  static const MembershipBatchOutcomeDtoReasonEnum intentConflict =
      _$membershipBatchOutcomeDtoReasonEnum_intentConflict;

  /// Why the membership was refused
  @BuiltValueEnumConst(wireName: r'learner_not_found')
  static const MembershipBatchOutcomeDtoReasonEnum learnerNotFound =
      _$membershipBatchOutcomeDtoReasonEnum_learnerNotFound;

  /// Why the membership was refused
  @BuiltValueEnumConst(wireName: r'learner_status_not_permitted')
  static const MembershipBatchOutcomeDtoReasonEnum learnerStatusNotPermitted =
      _$membershipBatchOutcomeDtoReasonEnum_learnerStatusNotPermitted;

  /// Why the membership was refused
  @BuiltValueEnumConst(wireName: r'period_not_found')
  static const MembershipBatchOutcomeDtoReasonEnum periodNotFound =
      _$membershipBatchOutcomeDtoReasonEnum_periodNotFound;

  /// Why the membership was refused
  @BuiltValueEnumConst(wireName: r'period_closed')
  static const MembershipBatchOutcomeDtoReasonEnum periodClosed =
      _$membershipBatchOutcomeDtoReasonEnum_periodClosed;

  /// Why the membership was refused
  @BuiltValueEnumConst(wireName: r'section_not_found')
  static const MembershipBatchOutcomeDtoReasonEnum sectionNotFound =
      _$membershipBatchOutcomeDtoReasonEnum_sectionNotFound;

  /// Why the membership was refused
  @BuiltValueEnumConst(wireName: r'section_not_in_period')
  static const MembershipBatchOutcomeDtoReasonEnum sectionNotInPeriod =
      _$membershipBatchOutcomeDtoReasonEnum_sectionNotInPeriod;

  /// Why the membership was refused
  @BuiltValueEnumConst(wireName: r'section_full')
  static const MembershipBatchOutcomeDtoReasonEnum sectionFull =
      _$membershipBatchOutcomeDtoReasonEnum_sectionFull;

  /// Why the membership was refused
  @BuiltValueEnumConst(wireName: r'active_in_other_section')
  static const MembershipBatchOutcomeDtoReasonEnum activeInOtherSection =
      _$membershipBatchOutcomeDtoReasonEnum_activeInOtherSection;

  static Serializer<MembershipBatchOutcomeDtoReasonEnum> get serializer =>
      _$membershipBatchOutcomeDtoReasonEnumSerializer;

  const MembershipBatchOutcomeDtoReasonEnum._(String name) : super(name);

  static BuiltSet<MembershipBatchOutcomeDtoReasonEnum> get values =>
      _$membershipBatchOutcomeDtoReasonEnumValues;
  static MembershipBatchOutcomeDtoReasonEnum valueOf(String name) =>
      _$membershipBatchOutcomeDtoReasonEnumValueOf(name);
}
