//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'activity_participation_record_dto.g.dart';

/// ActivityParticipationRecordDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [organizationId]
/// * [activityId]
/// * [learnerId]
/// * [periodId]
/// * [status]
/// * [consentRef]
/// * [custodyRef]
/// * [consentCheckedAt]
/// * [custodyCheckedAt]
/// * [eligibilityCheckedAt]
/// * [intentId]
/// * [effectiveFrom]
/// * [effectiveTo]
/// * [withdrawIntentId]
/// * [createdBy]
/// * [createdAt]
/// * [updatedAt]
@BuiltValue()
abstract class ActivityParticipationRecordDto
    implements
        Built<
          ActivityParticipationRecordDto,
          ActivityParticipationRecordDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'activity_id')
  String get activityId;

  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  @BuiltValueField(wireName: r'period_id')
  String get periodId;

  @BuiltValueField(wireName: r'status')
  String get status;

  @BuiltValueField(wireName: r'consent_ref')
  String get consentRef;

  @BuiltValueField(wireName: r'custody_ref')
  String get custodyRef;

  @BuiltValueField(wireName: r'consent_checked_at')
  DateTime get consentCheckedAt;

  @BuiltValueField(wireName: r'custody_checked_at')
  DateTime get custodyCheckedAt;

  @BuiltValueField(wireName: r'eligibility_checked_at')
  DateTime get eligibilityCheckedAt;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'effective_from')
  DateTime get effectiveFrom;

  @BuiltValueField(wireName: r'effective_to')
  DateTime? get effectiveTo;

  @BuiltValueField(wireName: r'withdraw_intent_id')
  String? get withdrawIntentId;

  @BuiltValueField(wireName: r'created_by')
  String get createdBy;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime get updatedAt;

  ActivityParticipationRecordDto._();

  factory ActivityParticipationRecordDto([
    void updates(ActivityParticipationRecordDtoBuilder b),
  ]) = _$ActivityParticipationRecordDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ActivityParticipationRecordDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ActivityParticipationRecordDto> get serializer =>
      _$ActivityParticipationRecordDtoSerializer();
}

class _$ActivityParticipationRecordDtoSerializer
    implements PrimitiveSerializer<ActivityParticipationRecordDto> {
  @override
  final Iterable<Type> types = const [
    ActivityParticipationRecordDto,
    _$ActivityParticipationRecordDto,
  ];

  @override
  final String wireName = r'ActivityParticipationRecordDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ActivityParticipationRecordDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'activity_id';
    yield serializers.serialize(
      object.activityId,
      specifiedType: const FullType(String),
    );
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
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
      specifiedType: const FullType(String),
    );
    yield r'consent_ref';
    yield serializers.serialize(
      object.consentRef,
      specifiedType: const FullType(String),
    );
    yield r'custody_ref';
    yield serializers.serialize(
      object.custodyRef,
      specifiedType: const FullType(String),
    );
    yield r'consent_checked_at';
    yield serializers.serialize(
      object.consentCheckedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'custody_checked_at';
    yield serializers.serialize(
      object.custodyCheckedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'eligibility_checked_at';
    yield serializers.serialize(
      object.eligibilityCheckedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(DateTime),
    );
    yield r'effective_to';
    yield object.effectiveTo == null
        ? null
        : serializers.serialize(
            object.effectiveTo,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'withdraw_intent_id';
    yield object.withdrawIntentId == null
        ? null
        : serializers.serialize(
            object.withdrawIntentId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'created_by';
    yield serializers.serialize(
      object.createdBy,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'updated_at';
    yield serializers.serialize(
      object.updatedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ActivityParticipationRecordDto object, {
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
    required ActivityParticipationRecordDtoBuilder result,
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
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'activity_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.activityId = valueDes;
          break;
        case r'learner_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerId = valueDes;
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
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.status = valueDes;
          break;
        case r'consent_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.consentRef = valueDes;
          break;
        case r'custody_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.custodyRef = valueDes;
          break;
        case r'consent_checked_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.consentCheckedAt = valueDes;
          break;
        case r'custody_checked_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.custodyCheckedAt = valueDes;
          break;
        case r'eligibility_checked_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.eligibilityCheckedAt = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'effective_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.effectiveFrom = valueDes;
          break;
        case r'effective_to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.effectiveTo = valueDes;
          break;
        case r'withdraw_intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.withdrawIntentId = valueDes;
          break;
        case r'created_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.createdBy = valueDes;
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
        case r'updated_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.updatedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ActivityParticipationRecordDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ActivityParticipationRecordDtoBuilder();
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
