//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tenancy_lifecycle_cancel_service_dto.g.dart';

/// TenancyLifecycleCancelServiceDto
///
/// Properties:
/// * [subscriptionId] - The tenant subscription being cancelled
/// * [policyVersion] - Approved cancellation policy version reviewed
/// * [requestedEffectiveAt] - Requested effective time. The recorded time is never earlier than the end of the policy notice period.
/// * [reason]
/// * [intentId] - Stable client intent id (1-128 chars)
@BuiltValue()
abstract class TenancyLifecycleCancelServiceDto
    implements
        Built<
          TenancyLifecycleCancelServiceDto,
          TenancyLifecycleCancelServiceDtoBuilder
        > {
  /// The tenant subscription being cancelled
  @BuiltValueField(wireName: r'subscription_id')
  String get subscriptionId;

  /// Approved cancellation policy version reviewed
  @BuiltValueField(wireName: r'policy_version')
  num get policyVersion;

  /// Requested effective time. The recorded time is never earlier than the end of the policy notice period.
  @BuiltValueField(wireName: r'requested_effective_at')
  DateTime get requestedEffectiveAt;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Stable client intent id (1-128 chars)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  TenancyLifecycleCancelServiceDto._();

  factory TenancyLifecycleCancelServiceDto([
    void updates(TenancyLifecycleCancelServiceDtoBuilder b),
  ]) = _$TenancyLifecycleCancelServiceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TenancyLifecycleCancelServiceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TenancyLifecycleCancelServiceDto> get serializer =>
      _$TenancyLifecycleCancelServiceDtoSerializer();
}

class _$TenancyLifecycleCancelServiceDtoSerializer
    implements PrimitiveSerializer<TenancyLifecycleCancelServiceDto> {
  @override
  final Iterable<Type> types = const [
    TenancyLifecycleCancelServiceDto,
    _$TenancyLifecycleCancelServiceDto,
  ];

  @override
  final String wireName = r'TenancyLifecycleCancelServiceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TenancyLifecycleCancelServiceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'subscription_id';
    yield serializers.serialize(
      object.subscriptionId,
      specifiedType: const FullType(String),
    );
    yield r'policy_version';
    yield serializers.serialize(
      object.policyVersion,
      specifiedType: const FullType(num),
    );
    yield r'requested_effective_at';
    yield serializers.serialize(
      object.requestedEffectiveAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TenancyLifecycleCancelServiceDto object, {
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
    required TenancyLifecycleCancelServiceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'subscription_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.subscriptionId = valueDes;
          break;
        case r'policy_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.policyVersion = valueDes;
          break;
        case r'requested_effective_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.requestedEffectiveAt = valueDes;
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
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TenancyLifecycleCancelServiceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TenancyLifecycleCancelServiceDtoBuilder();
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
