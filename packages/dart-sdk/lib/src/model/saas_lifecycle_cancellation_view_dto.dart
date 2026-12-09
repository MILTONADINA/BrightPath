//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/saas_lifecycle_billing_consequences_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'saas_lifecycle_cancellation_view_dto.g.dart';

/// SaasLifecycleCancellationViewDto
///
/// Properties:
/// * [id]
/// * [subscriptionId]
/// * [intentId]
/// * [effectiveAt]
/// * [reason]
/// * [billingConsequences]
/// * [tenantRetained]
/// * [replayed]
@BuiltValue()
abstract class SaasLifecycleCancellationViewDto
    implements
        Built<
          SaasLifecycleCancellationViewDto,
          SaasLifecycleCancellationViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'subscription_id')
  String get subscriptionId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'effective_at')
  DateTime get effectiveAt;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'billing_consequences')
  SaasLifecycleBillingConsequencesDto get billingConsequences;

  @BuiltValueField(wireName: r'tenant_retained')
  bool get tenantRetained;

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  SaasLifecycleCancellationViewDto._();

  factory SaasLifecycleCancellationViewDto([
    void updates(SaasLifecycleCancellationViewDtoBuilder b),
  ]) = _$SaasLifecycleCancellationViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SaasLifecycleCancellationViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SaasLifecycleCancellationViewDto> get serializer =>
      _$SaasLifecycleCancellationViewDtoSerializer();
}

class _$SaasLifecycleCancellationViewDtoSerializer
    implements PrimitiveSerializer<SaasLifecycleCancellationViewDto> {
  @override
  final Iterable<Type> types = const [
    SaasLifecycleCancellationViewDto,
    _$SaasLifecycleCancellationViewDto,
  ];

  @override
  final String wireName = r'SaasLifecycleCancellationViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SaasLifecycleCancellationViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'subscription_id';
    yield serializers.serialize(
      object.subscriptionId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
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
    yield r'billing_consequences';
    yield serializers.serialize(
      object.billingConsequences,
      specifiedType: const FullType(SaasLifecycleBillingConsequencesDto),
    );
    yield r'tenant_retained';
    yield serializers.serialize(
      object.tenantRetained,
      specifiedType: const FullType(bool),
    );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SaasLifecycleCancellationViewDto object, {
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
    required SaasLifecycleCancellationViewDtoBuilder result,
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
        case r'subscription_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.subscriptionId = valueDes;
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
        case r'effective_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.effectiveAt = valueDes;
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
        case r'billing_consequences':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SaasLifecycleBillingConsequencesDto,
                    ),
                  )
                  as SaasLifecycleBillingConsequencesDto;
          result.billingConsequences.replace(valueDes);
          break;
        case r'tenant_retained':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.tenantRetained = valueDes;
          break;
        case r'replayed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.replayed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SaasLifecycleCancellationViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SaasLifecycleCancellationViewDtoBuilder();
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
