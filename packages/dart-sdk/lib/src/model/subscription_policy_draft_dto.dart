//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'subscription_policy_draft_dto.g.dart';

/// SubscriptionPolicyDraftDto
///
/// Properties:
/// * [intentId]
/// * [tenantId] - Omitted: the platform default
/// * [gracePeriodHours]
/// * [noticeHours]
/// * [appealWindowHours]
/// * [skewToleranceSeconds]
/// * [outageRule]
/// * [allowsImmediateCancel]
/// * [minimumRights]
/// * [effectiveAt]
/// * [reason]
@BuiltValue()
abstract class SubscriptionPolicyDraftDto
    implements
        Built<SubscriptionPolicyDraftDto, SubscriptionPolicyDraftDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Omitted: the platform default
  @BuiltValueField(wireName: r'tenant_id')
  String? get tenantId;

  @BuiltValueField(wireName: r'grace_period_hours')
  num? get gracePeriodHours;

  @BuiltValueField(wireName: r'notice_hours')
  num? get noticeHours;

  @BuiltValueField(wireName: r'appeal_window_hours')
  num? get appealWindowHours;

  @BuiltValueField(wireName: r'skew_tolerance_seconds')
  num get skewToleranceSeconds;

  @BuiltValueField(wireName: r'outage_rule')
  SubscriptionPolicyDraftDtoOutageRuleEnum? get outageRule;
  // enum outageRuleEnum {  extend_grace,  retain_access,  };

  @BuiltValueField(wireName: r'allows_immediate_cancel')
  bool? get allowsImmediateCancel;

  @BuiltValueField(wireName: r'minimum_rights')
  BuiltList<String> get minimumRights;

  @BuiltValueField(wireName: r'effective_at')
  DateTime get effectiveAt;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  SubscriptionPolicyDraftDto._();

  factory SubscriptionPolicyDraftDto(
          [void updates(SubscriptionPolicyDraftDtoBuilder b)]) =
      _$SubscriptionPolicyDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SubscriptionPolicyDraftDtoBuilder b) =>
      b..allowsImmediateCancel = false;

  @BuiltValueSerializer(custom: true)
  static Serializer<SubscriptionPolicyDraftDto> get serializer =>
      _$SubscriptionPolicyDraftDtoSerializer();
}

class _$SubscriptionPolicyDraftDtoSerializer
    implements PrimitiveSerializer<SubscriptionPolicyDraftDto> {
  @override
  final Iterable<Type> types = const [
    SubscriptionPolicyDraftDto,
    _$SubscriptionPolicyDraftDto
  ];

  @override
  final String wireName = r'SubscriptionPolicyDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SubscriptionPolicyDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    if (object.tenantId != null) {
      yield r'tenant_id';
      yield serializers.serialize(
        object.tenantId,
        specifiedType: const FullType(String),
      );
    }
    if (object.gracePeriodHours != null) {
      yield r'grace_period_hours';
      yield serializers.serialize(
        object.gracePeriodHours,
        specifiedType: const FullType(num),
      );
    }
    if (object.noticeHours != null) {
      yield r'notice_hours';
      yield serializers.serialize(
        object.noticeHours,
        specifiedType: const FullType(num),
      );
    }
    if (object.appealWindowHours != null) {
      yield r'appeal_window_hours';
      yield serializers.serialize(
        object.appealWindowHours,
        specifiedType: const FullType(num),
      );
    }
    yield r'skew_tolerance_seconds';
    yield serializers.serialize(
      object.skewToleranceSeconds,
      specifiedType: const FullType(num),
    );
    if (object.outageRule != null) {
      yield r'outage_rule';
      yield serializers.serialize(
        object.outageRule,
        specifiedType: const FullType(SubscriptionPolicyDraftDtoOutageRuleEnum),
      );
    }
    if (object.allowsImmediateCancel != null) {
      yield r'allows_immediate_cancel';
      yield serializers.serialize(
        object.allowsImmediateCancel,
        specifiedType: const FullType(bool),
      );
    }
    yield r'minimum_rights';
    yield serializers.serialize(
      object.minimumRights,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'effective_at';
    yield serializers.serialize(
      object.effectiveAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SubscriptionPolicyDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required SubscriptionPolicyDraftDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'tenant_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.tenantId = valueDes;
          break;
        case r'grace_period_hours':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.gracePeriodHours = valueDes;
          break;
        case r'notice_hours':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.noticeHours = valueDes;
          break;
        case r'appeal_window_hours':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.appealWindowHours = valueDes;
          break;
        case r'skew_tolerance_seconds':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.skewToleranceSeconds = valueDes;
          break;
        case r'outage_rule':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(SubscriptionPolicyDraftDtoOutageRuleEnum),
          ) as SubscriptionPolicyDraftDtoOutageRuleEnum;
          result.outageRule = valueDes;
          break;
        case r'allows_immediate_cancel':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.allowsImmediateCancel = valueDes;
          break;
        case r'minimum_rights':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.minimumRights.replace(valueDes);
          break;
        case r'effective_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveAt = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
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
  SubscriptionPolicyDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SubscriptionPolicyDraftDtoBuilder();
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

class SubscriptionPolicyDraftDtoOutageRuleEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'extend_grace')
  static const SubscriptionPolicyDraftDtoOutageRuleEnum extendGrace =
      _$subscriptionPolicyDraftDtoOutageRuleEnum_extendGrace;
  @BuiltValueEnumConst(wireName: r'retain_access')
  static const SubscriptionPolicyDraftDtoOutageRuleEnum retainAccess =
      _$subscriptionPolicyDraftDtoOutageRuleEnum_retainAccess;

  static Serializer<SubscriptionPolicyDraftDtoOutageRuleEnum> get serializer =>
      _$subscriptionPolicyDraftDtoOutageRuleEnumSerializer;

  const SubscriptionPolicyDraftDtoOutageRuleEnum._(String name) : super(name);

  static BuiltSet<SubscriptionPolicyDraftDtoOutageRuleEnum> get values =>
      _$subscriptionPolicyDraftDtoOutageRuleEnumValues;
  static SubscriptionPolicyDraftDtoOutageRuleEnum valueOf(String name) =>
      _$subscriptionPolicyDraftDtoOutageRuleEnumValueOf(name);
}
