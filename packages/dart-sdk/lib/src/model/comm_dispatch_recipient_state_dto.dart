//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_dispatch_recipient_state_dto.g.dart';

/// CommDispatchRecipientStateDto
///
/// Properties:
/// * [operationRef] - The one provider operation for this recipient and channel
/// * [recipientRelationshipId]
/// * [channel]
/// * [outcome]
/// * [providerAccepted] - True only when the provider accepted the operation. Acceptance is not delivery and never a read.
/// * [pushed] - Null: this channel has no push wake. A push wake is never a read.
/// * [delivered] - Set only from an authenticated delivery report of a provider that supports them; null when unknown or unsupported.
/// * [readAcknowledged] - Null: this channel has no recipient acknowledgement source. Read is set only from an authenticated acknowledgement, never from provider or push state.
/// * [reason] - Registered reason code
/// * [notBefore]
/// * [updatedAt]
/// * [costMinor] - Verified operation cost in exact integer minor units; null when unknown
/// * [currency] - ISO 4217 currency of cost_minor; null when the cost is unverified
@BuiltValue()
abstract class CommDispatchRecipientStateDto
    implements
        Built<CommDispatchRecipientStateDto,
            CommDispatchRecipientStateDtoBuilder> {
  /// The one provider operation for this recipient and channel
  @BuiltValueField(wireName: r'operation_ref')
  String get operationRef;

  @BuiltValueField(wireName: r'recipient_relationship_id')
  String get recipientRelationshipId;

  @BuiltValueField(wireName: r'channel')
  String get channel;

  @BuiltValueField(wireName: r'outcome')
  CommDispatchRecipientStateDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  pending,  suppressed,  accepted,  delivered,  undelivered,  failed,  indeterminate,  };

  /// True only when the provider accepted the operation. Acceptance is not delivery and never a read.
  @BuiltValueField(wireName: r'provider_accepted')
  bool get providerAccepted;

  /// Null: this channel has no push wake. A push wake is never a read.
  @BuiltValueField(wireName: r'pushed')
  bool? get pushed;

  /// Set only from an authenticated delivery report of a provider that supports them; null when unknown or unsupported.
  @BuiltValueField(wireName: r'delivered')
  bool? get delivered;

  /// Null: this channel has no recipient acknowledgement source. Read is set only from an authenticated acknowledgement, never from provider or push state.
  @BuiltValueField(wireName: r'read_acknowledged')
  bool? get readAcknowledged;

  /// Registered reason code
  @BuiltValueField(wireName: r'reason')
  String? get reason;

  @BuiltValueField(wireName: r'not_before')
  DateTime? get notBefore;

  @BuiltValueField(wireName: r'updated_at')
  DateTime get updatedAt;

  /// Verified operation cost in exact integer minor units; null when unknown
  @BuiltValueField(wireName: r'cost_minor')
  String? get costMinor;

  /// ISO 4217 currency of cost_minor; null when the cost is unverified
  @BuiltValueField(wireName: r'currency')
  String? get currency;

  CommDispatchRecipientStateDto._();

  factory CommDispatchRecipientStateDto(
          [void updates(CommDispatchRecipientStateDtoBuilder b)]) =
      _$CommDispatchRecipientStateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommDispatchRecipientStateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommDispatchRecipientStateDto> get serializer =>
      _$CommDispatchRecipientStateDtoSerializer();
}

class _$CommDispatchRecipientStateDtoSerializer
    implements PrimitiveSerializer<CommDispatchRecipientStateDto> {
  @override
  final Iterable<Type> types = const [
    CommDispatchRecipientStateDto,
    _$CommDispatchRecipientStateDto
  ];

  @override
  final String wireName = r'CommDispatchRecipientStateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommDispatchRecipientStateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'operation_ref';
    yield serializers.serialize(
      object.operationRef,
      specifiedType: const FullType(String),
    );
    yield r'recipient_relationship_id';
    yield serializers.serialize(
      object.recipientRelationshipId,
      specifiedType: const FullType(String),
    );
    yield r'channel';
    yield serializers.serialize(
      object.channel,
      specifiedType: const FullType(String),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(CommDispatchRecipientStateDtoOutcomeEnum),
    );
    yield r'provider_accepted';
    yield serializers.serialize(
      object.providerAccepted,
      specifiedType: const FullType(bool),
    );
    yield r'pushed';
    yield object.pushed == null
        ? null
        : serializers.serialize(
            object.pushed,
            specifiedType: const FullType.nullable(bool),
          );
    yield r'delivered';
    yield object.delivered == null
        ? null
        : serializers.serialize(
            object.delivered,
            specifiedType: const FullType.nullable(bool),
          );
    yield r'read_acknowledged';
    yield object.readAcknowledged == null
        ? null
        : serializers.serialize(
            object.readAcknowledged,
            specifiedType: const FullType.nullable(bool),
          );
    yield r'reason';
    yield object.reason == null
        ? null
        : serializers.serialize(
            object.reason,
            specifiedType: const FullType.nullable(String),
          );
    yield r'not_before';
    yield object.notBefore == null
        ? null
        : serializers.serialize(
            object.notBefore,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'updated_at';
    yield serializers.serialize(
      object.updatedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'cost_minor';
    yield object.costMinor == null
        ? null
        : serializers.serialize(
            object.costMinor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'currency';
    yield object.currency == null
        ? null
        : serializers.serialize(
            object.currency,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    CommDispatchRecipientStateDto object, {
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
    required CommDispatchRecipientStateDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'operation_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.operationRef = valueDes;
          break;
        case r'recipient_relationship_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.recipientRelationshipId = valueDes;
          break;
        case r'channel':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.channel = valueDes;
          break;
        case r'outcome':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(CommDispatchRecipientStateDtoOutcomeEnum),
          ) as CommDispatchRecipientStateDtoOutcomeEnum;
          result.outcome = valueDes;
          break;
        case r'provider_accepted':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.providerAccepted = valueDes;
          break;
        case r'pushed':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(bool),
          ) as bool?;
          if (valueDes == null) continue;
          result.pushed = valueDes;
          break;
        case r'delivered':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(bool),
          ) as bool?;
          if (valueDes == null) continue;
          result.delivered = valueDes;
          break;
        case r'read_acknowledged':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(bool),
          ) as bool?;
          if (valueDes == null) continue;
          result.readAcknowledged = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.reason = valueDes;
          break;
        case r'not_before':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
          result.notBefore = valueDes;
          break;
        case r'updated_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.updatedAt = valueDes;
          break;
        case r'cost_minor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.costMinor = valueDes;
          break;
        case r'currency':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.currency = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CommDispatchRecipientStateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommDispatchRecipientStateDtoBuilder();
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

class CommDispatchRecipientStateDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'pending')
  static const CommDispatchRecipientStateDtoOutcomeEnum pending =
      _$commDispatchRecipientStateDtoOutcomeEnum_pending;
  @BuiltValueEnumConst(wireName: r'suppressed')
  static const CommDispatchRecipientStateDtoOutcomeEnum suppressed =
      _$commDispatchRecipientStateDtoOutcomeEnum_suppressed;
  @BuiltValueEnumConst(wireName: r'accepted')
  static const CommDispatchRecipientStateDtoOutcomeEnum accepted =
      _$commDispatchRecipientStateDtoOutcomeEnum_accepted;
  @BuiltValueEnumConst(wireName: r'delivered')
  static const CommDispatchRecipientStateDtoOutcomeEnum delivered =
      _$commDispatchRecipientStateDtoOutcomeEnum_delivered;
  @BuiltValueEnumConst(wireName: r'undelivered')
  static const CommDispatchRecipientStateDtoOutcomeEnum undelivered =
      _$commDispatchRecipientStateDtoOutcomeEnum_undelivered;
  @BuiltValueEnumConst(wireName: r'failed')
  static const CommDispatchRecipientStateDtoOutcomeEnum failed =
      _$commDispatchRecipientStateDtoOutcomeEnum_failed;
  @BuiltValueEnumConst(wireName: r'indeterminate')
  static const CommDispatchRecipientStateDtoOutcomeEnum indeterminate =
      _$commDispatchRecipientStateDtoOutcomeEnum_indeterminate;

  static Serializer<CommDispatchRecipientStateDtoOutcomeEnum> get serializer =>
      _$commDispatchRecipientStateDtoOutcomeEnumSerializer;

  const CommDispatchRecipientStateDtoOutcomeEnum._(String name) : super(name);

  static BuiltSet<CommDispatchRecipientStateDtoOutcomeEnum> get values =>
      _$commDispatchRecipientStateDtoOutcomeEnumValues;
  static CommDispatchRecipientStateDtoOutcomeEnum valueOf(String name) =>
      _$commDispatchRecipientStateDtoOutcomeEnumValueOf(name);
}
