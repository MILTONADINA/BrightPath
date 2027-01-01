//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'owner_scheduled_cancellation_dto.g.dart';

/// OwnerScheduledCancellationDto
///
/// Properties:
/// * [policyVersion]
/// * [effectiveAt]
/// * [noticeEndsAt]
/// * [appealEndsAt]
/// * [reactivationEligibleUntil]
/// * [retainedPaths]
/// * [billingStopState]
@BuiltValue()
abstract class OwnerScheduledCancellationDto
    implements
        Built<OwnerScheduledCancellationDto,
            OwnerScheduledCancellationDtoBuilder> {
  @BuiltValueField(wireName: r'policy_version')
  num get policyVersion;

  @BuiltValueField(wireName: r'effective_at')
  DateTime get effectiveAt;

  @BuiltValueField(wireName: r'notice_ends_at')
  DateTime get noticeEndsAt;

  @BuiltValueField(wireName: r'appeal_ends_at')
  DateTime get appealEndsAt;

  @BuiltValueField(wireName: r'reactivation_eligible_until')
  DateTime get reactivationEligibleUntil;

  @BuiltValueField(wireName: r'retained_paths')
  BuiltList<String> get retainedPaths;

  @BuiltValueField(wireName: r'billing_stop_state')
  OwnerScheduledCancellationDtoBillingStopStateEnum get billingStopState;
  // enum billingStopStateEnum {  pending,  stopped,  indeterminate,  };

  OwnerScheduledCancellationDto._();

  factory OwnerScheduledCancellationDto(
          [void updates(OwnerScheduledCancellationDtoBuilder b)]) =
      _$OwnerScheduledCancellationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(OwnerScheduledCancellationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<OwnerScheduledCancellationDto> get serializer =>
      _$OwnerScheduledCancellationDtoSerializer();
}

class _$OwnerScheduledCancellationDtoSerializer
    implements PrimitiveSerializer<OwnerScheduledCancellationDto> {
  @override
  final Iterable<Type> types = const [
    OwnerScheduledCancellationDto,
    _$OwnerScheduledCancellationDto
  ];

  @override
  final String wireName = r'OwnerScheduledCancellationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    OwnerScheduledCancellationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'policy_version';
    yield serializers.serialize(
      object.policyVersion,
      specifiedType: const FullType(num),
    );
    yield r'effective_at';
    yield serializers.serialize(
      object.effectiveAt,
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
      specifiedType:
          const FullType(OwnerScheduledCancellationDtoBillingStopStateEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    OwnerScheduledCancellationDto object, {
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
    required OwnerScheduledCancellationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'policy_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.policyVersion = valueDes;
          break;
        case r'effective_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveAt = valueDes;
          break;
        case r'notice_ends_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.noticeEndsAt = valueDes;
          break;
        case r'appeal_ends_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.appealEndsAt = valueDes;
          break;
        case r'reactivation_eligible_until':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.reactivationEligibleUntil = valueDes;
          break;
        case r'retained_paths':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.retainedPaths.replace(valueDes);
          break;
        case r'billing_stop_state':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                OwnerScheduledCancellationDtoBillingStopStateEnum),
          ) as OwnerScheduledCancellationDtoBillingStopStateEnum;
          result.billingStopState = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  OwnerScheduledCancellationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = OwnerScheduledCancellationDtoBuilder();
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

class OwnerScheduledCancellationDtoBillingStopStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'pending')
  static const OwnerScheduledCancellationDtoBillingStopStateEnum pending =
      _$ownerScheduledCancellationDtoBillingStopStateEnum_pending;
  @BuiltValueEnumConst(wireName: r'stopped')
  static const OwnerScheduledCancellationDtoBillingStopStateEnum stopped =
      _$ownerScheduledCancellationDtoBillingStopStateEnum_stopped;
  @BuiltValueEnumConst(wireName: r'indeterminate')
  static const OwnerScheduledCancellationDtoBillingStopStateEnum indeterminate =
      _$ownerScheduledCancellationDtoBillingStopStateEnum_indeterminate;

  static Serializer<OwnerScheduledCancellationDtoBillingStopStateEnum>
      get serializer =>
          _$ownerScheduledCancellationDtoBillingStopStateEnumSerializer;

  const OwnerScheduledCancellationDtoBillingStopStateEnum._(String name)
      : super(name);

  static BuiltSet<OwnerScheduledCancellationDtoBillingStopStateEnum>
      get values => _$ownerScheduledCancellationDtoBillingStopStateEnumValues;
  static OwnerScheduledCancellationDtoBillingStopStateEnum valueOf(
          String name) =>
      _$ownerScheduledCancellationDtoBillingStopStateEnumValueOf(name);
}
