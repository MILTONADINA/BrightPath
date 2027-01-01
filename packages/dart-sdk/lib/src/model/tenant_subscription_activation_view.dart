//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/activated_subscription_response.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tenant_subscription_activation_view.g.dart';

/// TenantSubscriptionActivationView
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [offerId]
/// * [offerVersion]
/// * [state]
/// * [evidenceRef]
/// * [effectId]
/// * [intentId]
/// * [requestDigest]
/// * [activatedBy]
/// * [activatedAt]
/// * [createdAt]
/// * [heldReason] - A payment is held for reconciliation
/// * [paidEvidenceAt]
/// * [subscription]
@BuiltValue()
abstract class TenantSubscriptionActivationView
    implements
        Built<TenantSubscriptionActivationView,
            TenantSubscriptionActivationViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'offer_id')
  String get offerId;

  @BuiltValueField(wireName: r'offer_version')
  int get offerVersion;

  @BuiltValueField(wireName: r'state')
  String get state;

  @BuiltValueField(wireName: r'evidence_ref')
  String? get evidenceRef;

  @BuiltValueField(wireName: r'effect_id')
  String get effectId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'request_digest')
  String get requestDigest;

  @BuiltValueField(wireName: r'activated_by')
  String get activatedBy;

  @BuiltValueField(wireName: r'activated_at')
  DateTime? get activatedAt;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  /// A payment is held for reconciliation
  @BuiltValueField(wireName: r'held_reason')
  String? get heldReason;

  @BuiltValueField(wireName: r'paid_evidence_at')
  DateTime? get paidEvidenceAt;

  @BuiltValueField(wireName: r'subscription')
  ActivatedSubscriptionResponse? get subscription;

  TenantSubscriptionActivationView._();

  factory TenantSubscriptionActivationView(
          [void updates(TenantSubscriptionActivationViewBuilder b)]) =
      _$TenantSubscriptionActivationView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TenantSubscriptionActivationViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TenantSubscriptionActivationView> get serializer =>
      _$TenantSubscriptionActivationViewSerializer();
}

class _$TenantSubscriptionActivationViewSerializer
    implements PrimitiveSerializer<TenantSubscriptionActivationView> {
  @override
  final Iterable<Type> types = const [
    TenantSubscriptionActivationView,
    _$TenantSubscriptionActivationView
  ];

  @override
  final String wireName = r'TenantSubscriptionActivationView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TenantSubscriptionActivationView object, {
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
    yield r'offer_id';
    yield serializers.serialize(
      object.offerId,
      specifiedType: const FullType(String),
    );
    yield r'offer_version';
    yield serializers.serialize(
      object.offerVersion,
      specifiedType: const FullType(int),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(String),
    );
    yield r'evidence_ref';
    yield object.evidenceRef == null
        ? null
        : serializers.serialize(
            object.evidenceRef,
            specifiedType: const FullType.nullable(String),
          );
    yield r'effect_id';
    yield serializers.serialize(
      object.effectId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'request_digest';
    yield serializers.serialize(
      object.requestDigest,
      specifiedType: const FullType(String),
    );
    yield r'activated_by';
    yield serializers.serialize(
      object.activatedBy,
      specifiedType: const FullType(String),
    );
    yield r'activated_at';
    yield object.activatedAt == null
        ? null
        : serializers.serialize(
            object.activatedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'held_reason';
    yield object.heldReason == null
        ? null
        : serializers.serialize(
            object.heldReason,
            specifiedType: const FullType.nullable(String),
          );
    yield r'paid_evidence_at';
    yield object.paidEvidenceAt == null
        ? null
        : serializers.serialize(
            object.paidEvidenceAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'subscription';
    yield object.subscription == null
        ? null
        : serializers.serialize(
            object.subscription,
            specifiedType:
                const FullType.nullable(ActivatedSubscriptionResponse),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    TenantSubscriptionActivationView object, {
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
    required TenantSubscriptionActivationViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'tenant_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.tenantId = valueDes;
          break;
        case r'offer_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.offerId = valueDes;
          break;
        case r'offer_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.offerVersion = valueDes;
          break;
        case r'state':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.state = valueDes;
          break;
        case r'evidence_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.evidenceRef = valueDes;
          break;
        case r'effect_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.effectId = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'request_digest':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.requestDigest = valueDes;
          break;
        case r'activated_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.activatedBy = valueDes;
          break;
        case r'activated_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
          result.activatedAt = valueDes;
          break;
        case r'created_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.createdAt = valueDes;
          break;
        case r'held_reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.heldReason = valueDes;
          break;
        case r'paid_evidence_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
          result.paidEvidenceAt = valueDes;
          break;
        case r'subscription':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType.nullable(ActivatedSubscriptionResponse),
          ) as ActivatedSubscriptionResponse?;
          if (valueDes == null) continue;
          result.subscription.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TenantSubscriptionActivationView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TenantSubscriptionActivationViewBuilder();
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
