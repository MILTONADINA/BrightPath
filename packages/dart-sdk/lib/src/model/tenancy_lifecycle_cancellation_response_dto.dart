//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tenancy_lifecycle_cancellation_response_dto.g.dart';

/// TenancyLifecycleCancellationResponseDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [subscriptionId]
/// * [policyId]
/// * [policyVersion]
/// * [state]
/// * [requestedAt]
/// * [noticeEndsAt]
/// * [appealEndsAt]
/// * [effectiveAt]
/// * [reactivationEligibleUntil]
/// * [retainedPaths] - Retained path classes under the policy
/// * [billingStopState]
/// * [billingStopEffectId]
/// * [billingStopRef]
/// * [reason]
/// * [requestedBy]
/// * [version]
/// * [createdAt]
@BuiltValue()
abstract class TenancyLifecycleCancellationResponseDto
    implements
        Built<
          TenancyLifecycleCancellationResponseDto,
          TenancyLifecycleCancellationResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'subscription_id')
  String get subscriptionId;

  @BuiltValueField(wireName: r'policy_id')
  String get policyId;

  @BuiltValueField(wireName: r'policy_version')
  num get policyVersion;

  @BuiltValueField(wireName: r'state')
  TenancyLifecycleCancellationResponseDtoStateEnum get state;
  // enum stateEnum {  scheduled,  withdrawn,  };

  @BuiltValueField(wireName: r'requested_at')
  DateTime get requestedAt;

  @BuiltValueField(wireName: r'notice_ends_at')
  DateTime get noticeEndsAt;

  @BuiltValueField(wireName: r'appeal_ends_at')
  DateTime get appealEndsAt;

  @BuiltValueField(wireName: r'effective_at')
  DateTime get effectiveAt;

  @BuiltValueField(wireName: r'reactivation_eligible_until')
  DateTime get reactivationEligibleUntil;

  /// Retained path classes under the policy
  @BuiltValueField(wireName: r'retained_paths')
  BuiltList<String> get retainedPaths;

  @BuiltValueField(wireName: r'billing_stop_state')
  TenancyLifecycleCancellationResponseDtoBillingStopStateEnum
  get billingStopState;
  // enum billingStopStateEnum {  pending,  stopped,  indeterminate,  };

  @BuiltValueField(wireName: r'billing_stop_effect_id')
  String get billingStopEffectId;

  @BuiltValueField(wireName: r'billing_stop_ref')
  String? get billingStopRef;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'requested_by')
  String get requestedBy;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  TenancyLifecycleCancellationResponseDto._();

  factory TenancyLifecycleCancellationResponseDto([
    void updates(TenancyLifecycleCancellationResponseDtoBuilder b),
  ]) = _$TenancyLifecycleCancellationResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TenancyLifecycleCancellationResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TenancyLifecycleCancellationResponseDto> get serializer =>
      _$TenancyLifecycleCancellationResponseDtoSerializer();
}

class _$TenancyLifecycleCancellationResponseDtoSerializer
    implements PrimitiveSerializer<TenancyLifecycleCancellationResponseDto> {
  @override
  final Iterable<Type> types = const [
    TenancyLifecycleCancellationResponseDto,
    _$TenancyLifecycleCancellationResponseDto,
  ];

  @override
  final String wireName = r'TenancyLifecycleCancellationResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TenancyLifecycleCancellationResponseDto object, {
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
    yield r'subscription_id';
    yield serializers.serialize(
      object.subscriptionId,
      specifiedType: const FullType(String),
    );
    yield r'policy_id';
    yield serializers.serialize(
      object.policyId,
      specifiedType: const FullType(String),
    );
    yield r'policy_version';
    yield serializers.serialize(
      object.policyVersion,
      specifiedType: const FullType(num),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        TenancyLifecycleCancellationResponseDtoStateEnum,
      ),
    );
    yield r'requested_at';
    yield serializers.serialize(
      object.requestedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'notice_ends_at';
    yield serializers.serialize(
      object.noticeEndsAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'appeal_ends_at';
    yield serializers.serialize(
      object.appealEndsAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'effective_at';
    yield serializers.serialize(
      object.effectiveAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'reactivation_eligible_until';
    yield serializers.serialize(
      object.reactivationEligibleUntil,
      specifiedType: const FullType(DateTime),
    );
    yield r'retained_paths';
    yield serializers.serialize(
      object.retainedPaths,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'billing_stop_state';
    yield serializers.serialize(
      object.billingStopState,
      specifiedType: const FullType(
        TenancyLifecycleCancellationResponseDtoBillingStopStateEnum,
      ),
    );
    yield r'billing_stop_effect_id';
    yield serializers.serialize(
      object.billingStopEffectId,
      specifiedType: const FullType(String),
    );
    if (object.billingStopRef != null) {
      yield r'billing_stop_ref';
      yield serializers.serialize(
        object.billingStopRef,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'requested_by';
    yield serializers.serialize(
      object.requestedBy,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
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
    TenancyLifecycleCancellationResponseDto object, {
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
    required TenancyLifecycleCancellationResponseDtoBuilder result,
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
        case r'subscription_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.subscriptionId = valueDes;
          break;
        case r'policy_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.policyId = valueDes;
          break;
        case r'policy_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.policyVersion = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TenancyLifecycleCancellationResponseDtoStateEnum,
                    ),
                  )
                  as TenancyLifecycleCancellationResponseDtoStateEnum;
          result.state = valueDes;
          break;
        case r'requested_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.requestedAt = valueDes;
          break;
        case r'notice_ends_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.noticeEndsAt = valueDes;
          break;
        case r'appeal_ends_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.appealEndsAt = valueDes;
          break;
        case r'effective_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.effectiveAt = valueDes;
          break;
        case r'reactivation_eligible_until':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.reactivationEligibleUntil = valueDes;
          break;
        case r'retained_paths':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.retainedPaths.replace(valueDes);
          break;
        case r'billing_stop_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TenancyLifecycleCancellationResponseDtoBillingStopStateEnum,
                    ),
                  )
                  as TenancyLifecycleCancellationResponseDtoBillingStopStateEnum;
          result.billingStopState = valueDes;
          break;
        case r'billing_stop_effect_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.billingStopEffectId = valueDes;
          break;
        case r'billing_stop_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.billingStopRef = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        case r'requested_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.requestedBy = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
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
  TenancyLifecycleCancellationResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TenancyLifecycleCancellationResponseDtoBuilder();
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

class TenancyLifecycleCancellationResponseDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'scheduled')
  static const TenancyLifecycleCancellationResponseDtoStateEnum scheduled =
      _$tenancyLifecycleCancellationResponseDtoStateEnum_scheduled;
  @BuiltValueEnumConst(wireName: r'withdrawn')
  static const TenancyLifecycleCancellationResponseDtoStateEnum withdrawn =
      _$tenancyLifecycleCancellationResponseDtoStateEnum_withdrawn;

  static Serializer<TenancyLifecycleCancellationResponseDtoStateEnum>
  get serializer =>
      _$tenancyLifecycleCancellationResponseDtoStateEnumSerializer;

  const TenancyLifecycleCancellationResponseDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<TenancyLifecycleCancellationResponseDtoStateEnum>
  get values => _$tenancyLifecycleCancellationResponseDtoStateEnumValues;
  static TenancyLifecycleCancellationResponseDtoStateEnum valueOf(
    String name,
  ) => _$tenancyLifecycleCancellationResponseDtoStateEnumValueOf(name);
}

class TenancyLifecycleCancellationResponseDtoBillingStopStateEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'pending')
  static const TenancyLifecycleCancellationResponseDtoBillingStopStateEnum
  pending =
      _$tenancyLifecycleCancellationResponseDtoBillingStopStateEnum_pending;
  @BuiltValueEnumConst(wireName: r'stopped')
  static const TenancyLifecycleCancellationResponseDtoBillingStopStateEnum
  stopped =
      _$tenancyLifecycleCancellationResponseDtoBillingStopStateEnum_stopped;
  @BuiltValueEnumConst(wireName: r'indeterminate')
  static const TenancyLifecycleCancellationResponseDtoBillingStopStateEnum
  indeterminate =
      _$tenancyLifecycleCancellationResponseDtoBillingStopStateEnum_indeterminate;

  static Serializer<TenancyLifecycleCancellationResponseDtoBillingStopStateEnum>
  get serializer =>
      _$tenancyLifecycleCancellationResponseDtoBillingStopStateEnumSerializer;

  const TenancyLifecycleCancellationResponseDtoBillingStopStateEnum._(
    String name,
  ) : super(name);

  static BuiltSet<TenancyLifecycleCancellationResponseDtoBillingStopStateEnum>
  get values =>
      _$tenancyLifecycleCancellationResponseDtoBillingStopStateEnumValues;
  static TenancyLifecycleCancellationResponseDtoBillingStopStateEnum valueOf(
    String name,
  ) => _$tenancyLifecycleCancellationResponseDtoBillingStopStateEnumValueOf(
    name,
  );
}
