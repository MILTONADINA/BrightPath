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
/// * [reason]
/// * [effectiveFrom]
/// * [gracePeriodHours]
/// * [noticeHours]
/// * [appealWindowHours]
/// * [skewToleranceSeconds]
/// * [outageRule]
/// * [allowsImmediateCancel]
/// * [minimumRights]
@BuiltValue()
abstract class SubscriptionPolicyDraftDto
    implements
        Built<SubscriptionPolicyDraftDto, SubscriptionPolicyDraftDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'effective_from')
  DateTime? get effectiveFrom;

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
  bool get allowsImmediateCancel;

  @BuiltValueField(wireName: r'minimum_rights')
  BuiltList<String> get minimumRights;

  SubscriptionPolicyDraftDto._();

  factory SubscriptionPolicyDraftDto(
          [void updates(SubscriptionPolicyDraftDtoBuilder b)]) =
      _$SubscriptionPolicyDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SubscriptionPolicyDraftDtoBuilder b) => b;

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
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    if (object.effectiveFrom != null) {
      yield r'effective_from';
      yield serializers.serialize(
        object.effectiveFrom,
        specifiedType: const FullType(DateTime),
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
    yield r'allows_immediate_cancel';
    yield serializers.serialize(
      object.allowsImmediateCancel,
      specifiedType: const FullType(bool),
    );
    yield r'minimum_rights';
    yield serializers.serialize(
      object.minimumRights,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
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
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'effective_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveFrom = valueDes;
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
