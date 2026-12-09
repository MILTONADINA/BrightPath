//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'learner_membership_history_membership_dto.g.dart';

/// LearnerMembershipHistoryMembershipDto
///
/// Properties:
/// * [id]
/// * [cohortId]
/// * [periodId]
/// * [status]
/// * [closedReason]
/// * [effectiveFrom]
/// * [effectiveTo]
/// * [priorMembershipId]
/// * [origin]
@BuiltValue()
abstract class LearnerMembershipHistoryMembershipDto
    implements
        Built<
          LearnerMembershipHistoryMembershipDto,
          LearnerMembershipHistoryMembershipDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'cohort_id')
  String get cohortId;

  @BuiltValueField(wireName: r'period_id')
  String get periodId;

  @BuiltValueField(wireName: r'status')
  LearnerMembershipHistoryMembershipDtoStatusEnum get status;
  // enum statusEnum {  active,  closed,  };

  @BuiltValueField(wireName: r'closed_reason')
  LearnerMembershipHistoryMembershipDtoClosedReasonEnum? get closedReason;
  // enum closedReasonEnum {  promoted,  repeated,  graduated,  withdrawn,  transferred_out,  };

  @BuiltValueField(wireName: r'effective_from')
  String get effectiveFrom;

  @BuiltValueField(wireName: r'effective_to')
  String? get effectiveTo;

  @BuiltValueField(wireName: r'prior_membership_id')
  String? get priorMembershipId;

  @BuiltValueField(wireName: r'origin')
  LearnerMembershipHistoryMembershipDtoOriginEnum get origin;
  // enum originEnum {  decision,  reentry,  legacy,  transfer_in,  };

  LearnerMembershipHistoryMembershipDto._();

  factory LearnerMembershipHistoryMembershipDto([
    void updates(LearnerMembershipHistoryMembershipDtoBuilder b),
  ]) = _$LearnerMembershipHistoryMembershipDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LearnerMembershipHistoryMembershipDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LearnerMembershipHistoryMembershipDto> get serializer =>
      _$LearnerMembershipHistoryMembershipDtoSerializer();
}

class _$LearnerMembershipHistoryMembershipDtoSerializer
    implements PrimitiveSerializer<LearnerMembershipHistoryMembershipDto> {
  @override
  final Iterable<Type> types = const [
    LearnerMembershipHistoryMembershipDto,
    _$LearnerMembershipHistoryMembershipDto,
  ];

  @override
  final String wireName = r'LearnerMembershipHistoryMembershipDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LearnerMembershipHistoryMembershipDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'cohort_id';
    yield serializers.serialize(
      object.cohortId,
      specifiedType: const FullType(String),
    );
    yield r'period_id';
    yield serializers.serialize(
      object.periodId,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(
        LearnerMembershipHistoryMembershipDtoStatusEnum,
      ),
    );
    yield r'closed_reason';
    yield object.closedReason == null
        ? null
        : serializers.serialize(
            object.closedReason,
            specifiedType: const FullType.nullable(
              LearnerMembershipHistoryMembershipDtoClosedReasonEnum,
            ),
          );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(String),
    );
    yield r'effective_to';
    yield object.effectiveTo == null
        ? null
        : serializers.serialize(
            object.effectiveTo,
            specifiedType: const FullType.nullable(String),
          );
    yield r'prior_membership_id';
    yield object.priorMembershipId == null
        ? null
        : serializers.serialize(
            object.priorMembershipId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'origin';
    yield serializers.serialize(
      object.origin,
      specifiedType: const FullType(
        LearnerMembershipHistoryMembershipDtoOriginEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LearnerMembershipHistoryMembershipDto object, {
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
    required LearnerMembershipHistoryMembershipDtoBuilder result,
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
        case r'cohort_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.cohortId = valueDes;
          break;
        case r'period_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.periodId = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LearnerMembershipHistoryMembershipDtoStatusEnum,
                    ),
                  )
                  as LearnerMembershipHistoryMembershipDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'closed_reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      LearnerMembershipHistoryMembershipDtoClosedReasonEnum,
                    ),
                  )
                  as LearnerMembershipHistoryMembershipDtoClosedReasonEnum?;
          if (valueDes == null) continue;
          result.closedReason = valueDes;
          break;
        case r'effective_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.effectiveFrom = valueDes;
          break;
        case r'effective_to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.effectiveTo = valueDes;
          break;
        case r'prior_membership_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.priorMembershipId = valueDes;
          break;
        case r'origin':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LearnerMembershipHistoryMembershipDtoOriginEnum,
                    ),
                  )
                  as LearnerMembershipHistoryMembershipDtoOriginEnum;
          result.origin = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LearnerMembershipHistoryMembershipDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LearnerMembershipHistoryMembershipDtoBuilder();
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

class LearnerMembershipHistoryMembershipDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'active')
  static const LearnerMembershipHistoryMembershipDtoStatusEnum active =
      _$learnerMembershipHistoryMembershipDtoStatusEnum_active;
  @BuiltValueEnumConst(wireName: r'closed')
  static const LearnerMembershipHistoryMembershipDtoStatusEnum closed =
      _$learnerMembershipHistoryMembershipDtoStatusEnum_closed;

  static Serializer<LearnerMembershipHistoryMembershipDtoStatusEnum>
  get serializer => _$learnerMembershipHistoryMembershipDtoStatusEnumSerializer;

  const LearnerMembershipHistoryMembershipDtoStatusEnum._(String name)
    : super(name);

  static BuiltSet<LearnerMembershipHistoryMembershipDtoStatusEnum> get values =>
      _$learnerMembershipHistoryMembershipDtoStatusEnumValues;
  static LearnerMembershipHistoryMembershipDtoStatusEnum valueOf(String name) =>
      _$learnerMembershipHistoryMembershipDtoStatusEnumValueOf(name);
}

class LearnerMembershipHistoryMembershipDtoClosedReasonEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'promoted')
  static const LearnerMembershipHistoryMembershipDtoClosedReasonEnum promoted =
      _$learnerMembershipHistoryMembershipDtoClosedReasonEnum_promoted;
  @BuiltValueEnumConst(wireName: r'repeated')
  static const LearnerMembershipHistoryMembershipDtoClosedReasonEnum repeated =
      _$learnerMembershipHistoryMembershipDtoClosedReasonEnum_repeated;
  @BuiltValueEnumConst(wireName: r'graduated')
  static const LearnerMembershipHistoryMembershipDtoClosedReasonEnum graduated =
      _$learnerMembershipHistoryMembershipDtoClosedReasonEnum_graduated;
  @BuiltValueEnumConst(wireName: r'withdrawn')
  static const LearnerMembershipHistoryMembershipDtoClosedReasonEnum withdrawn =
      _$learnerMembershipHistoryMembershipDtoClosedReasonEnum_withdrawn;
  @BuiltValueEnumConst(wireName: r'transferred_out')
  static const LearnerMembershipHistoryMembershipDtoClosedReasonEnum
  transferredOut =
      _$learnerMembershipHistoryMembershipDtoClosedReasonEnum_transferredOut;

  static Serializer<LearnerMembershipHistoryMembershipDtoClosedReasonEnum>
  get serializer =>
      _$learnerMembershipHistoryMembershipDtoClosedReasonEnumSerializer;

  const LearnerMembershipHistoryMembershipDtoClosedReasonEnum._(String name)
    : super(name);

  static BuiltSet<LearnerMembershipHistoryMembershipDtoClosedReasonEnum>
  get values => _$learnerMembershipHistoryMembershipDtoClosedReasonEnumValues;
  static LearnerMembershipHistoryMembershipDtoClosedReasonEnum valueOf(
    String name,
  ) => _$learnerMembershipHistoryMembershipDtoClosedReasonEnumValueOf(name);
}

class LearnerMembershipHistoryMembershipDtoOriginEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'decision')
  static const LearnerMembershipHistoryMembershipDtoOriginEnum decision =
      _$learnerMembershipHistoryMembershipDtoOriginEnum_decision;
  @BuiltValueEnumConst(wireName: r'reentry')
  static const LearnerMembershipHistoryMembershipDtoOriginEnum reentry =
      _$learnerMembershipHistoryMembershipDtoOriginEnum_reentry;
  @BuiltValueEnumConst(wireName: r'legacy')
  static const LearnerMembershipHistoryMembershipDtoOriginEnum legacy =
      _$learnerMembershipHistoryMembershipDtoOriginEnum_legacy;
  @BuiltValueEnumConst(wireName: r'transfer_in')
  static const LearnerMembershipHistoryMembershipDtoOriginEnum transferIn =
      _$learnerMembershipHistoryMembershipDtoOriginEnum_transferIn;

  static Serializer<LearnerMembershipHistoryMembershipDtoOriginEnum>
  get serializer => _$learnerMembershipHistoryMembershipDtoOriginEnumSerializer;

  const LearnerMembershipHistoryMembershipDtoOriginEnum._(String name)
    : super(name);

  static BuiltSet<LearnerMembershipHistoryMembershipDtoOriginEnum> get values =>
      _$learnerMembershipHistoryMembershipDtoOriginEnumValues;
  static LearnerMembershipHistoryMembershipDtoOriginEnum valueOf(String name) =>
      _$learnerMembershipHistoryMembershipDtoOriginEnumValueOf(name);
}
