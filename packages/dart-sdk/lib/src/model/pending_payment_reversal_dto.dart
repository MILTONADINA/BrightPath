//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'pending_payment_reversal_dto.g.dart';

/// PendingPaymentReversalDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [organizationId]
/// * [paymentId]
/// * [studentId]
/// * [amount] - Exact money as a decimal string
/// * [currency]
/// * [paymentMethod]
/// * [reason]
/// * [status]
/// * [idempotencyKey] - Caller-supplied idempotency key
/// * [requestDigest] - SHA-256 digest of the request facts
/// * [requestedBy]
/// * [decidedBy]
/// * [decidedAt]
/// * [decisionNote]
/// * [createdAt]
/// * [updatedAt]
/// * [invoiceId]
/// * [invoiceCurrency]
@BuiltValue()
abstract class PendingPaymentReversalDto
    implements
        Built<PendingPaymentReversalDto, PendingPaymentReversalDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String? get organizationId;

  @BuiltValueField(wireName: r'payment_id')
  String get paymentId;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  /// Exact money as a decimal string
  @BuiltValueField(wireName: r'amount')
  String get amount;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'payment_method')
  PendingPaymentReversalDtoPaymentMethodEnum get paymentMethod;
  // enum paymentMethodEnum {  cash,  cheque,  bank_transfer,  };

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'status')
  PendingPaymentReversalDtoStatusEnum get status;
  // enum statusEnum {  requested,  applied,  rejected,  };

  /// Caller-supplied idempotency key
  @BuiltValueField(wireName: r'idempotency_key')
  String get idempotencyKey;

  /// SHA-256 digest of the request facts
  @BuiltValueField(wireName: r'request_digest')
  String get requestDigest;

  @BuiltValueField(wireName: r'requested_by')
  String get requestedBy;

  @BuiltValueField(wireName: r'decided_by')
  String? get decidedBy;

  @BuiltValueField(wireName: r'decided_at')
  DateTime? get decidedAt;

  @BuiltValueField(wireName: r'decision_note')
  String? get decisionNote;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime get updatedAt;

  @BuiltValueField(wireName: r'invoice_id')
  String? get invoiceId;

  @BuiltValueField(wireName: r'invoice_currency')
  String? get invoiceCurrency;

  PendingPaymentReversalDto._();

  factory PendingPaymentReversalDto([
    void updates(PendingPaymentReversalDtoBuilder b),
  ]) = _$PendingPaymentReversalDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PendingPaymentReversalDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PendingPaymentReversalDto> get serializer =>
      _$PendingPaymentReversalDtoSerializer();
}

class _$PendingPaymentReversalDtoSerializer
    implements PrimitiveSerializer<PendingPaymentReversalDto> {
  @override
  final Iterable<Type> types = const [
    PendingPaymentReversalDto,
    _$PendingPaymentReversalDto,
  ];

  @override
  final String wireName = r'PendingPaymentReversalDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PendingPaymentReversalDto object, {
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
    yield object.organizationId == null
        ? null
        : serializers.serialize(
            object.organizationId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'payment_id';
    yield serializers.serialize(
      object.paymentId,
      specifiedType: const FullType(String),
    );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'amount';
    yield serializers.serialize(
      object.amount,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'payment_method';
    yield serializers.serialize(
      object.paymentMethod,
      specifiedType: const FullType(PendingPaymentReversalDtoPaymentMethodEnum),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(PendingPaymentReversalDtoStatusEnum),
    );
    yield r'idempotency_key';
    yield serializers.serialize(
      object.idempotencyKey,
      specifiedType: const FullType(String),
    );
    yield r'request_digest';
    yield serializers.serialize(
      object.requestDigest,
      specifiedType: const FullType(String),
    );
    yield r'requested_by';
    yield serializers.serialize(
      object.requestedBy,
      specifiedType: const FullType(String),
    );
    yield r'decided_by';
    yield object.decidedBy == null
        ? null
        : serializers.serialize(
            object.decidedBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'decided_at';
    yield object.decidedAt == null
        ? null
        : serializers.serialize(
            object.decidedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'decision_note';
    yield object.decisionNote == null
        ? null
        : serializers.serialize(
            object.decisionNote,
            specifiedType: const FullType.nullable(String),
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
    yield r'invoice_id';
    yield object.invoiceId == null
        ? null
        : serializers.serialize(
            object.invoiceId,
            specifiedType: const FullType.nullable(String),
          );
    if (object.invoiceCurrency != null) {
      yield r'invoice_currency';
      yield serializers.serialize(
        object.invoiceCurrency,
        specifiedType: const FullType.nullable(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    PendingPaymentReversalDto object, {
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
    required PendingPaymentReversalDtoBuilder result,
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
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.organizationId = valueDes;
          break;
        case r'payment_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.paymentId = valueDes;
          break;
        case r'student_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.studentId = valueDes;
          break;
        case r'amount':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.amount = valueDes;
          break;
        case r'currency':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.currency = valueDes;
          break;
        case r'payment_method':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
              PendingPaymentReversalDtoPaymentMethodEnum,
            ),
          ) as PendingPaymentReversalDtoPaymentMethodEnum;
          result.paymentMethod = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(PendingPaymentReversalDtoStatusEnum),
          ) as PendingPaymentReversalDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'idempotency_key':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.idempotencyKey = valueDes;
          break;
        case r'request_digest':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.requestDigest = valueDes;
          break;
        case r'requested_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.requestedBy = valueDes;
          break;
        case r'decided_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.decidedBy = valueDes;
          break;
        case r'decided_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
          result.decidedAt = valueDes;
          break;
        case r'decision_note':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.decisionNote = valueDes;
          break;
        case r'created_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.createdAt = valueDes;
          break;
        case r'updated_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.updatedAt = valueDes;
          break;
        case r'invoice_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.invoiceId = valueDes;
          break;
        case r'invoice_currency':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.invoiceCurrency = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PendingPaymentReversalDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PendingPaymentReversalDtoBuilder();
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

class PendingPaymentReversalDtoPaymentMethodEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'cash')
  static const PendingPaymentReversalDtoPaymentMethodEnum cash =
      _$pendingPaymentReversalDtoPaymentMethodEnum_cash;
  @BuiltValueEnumConst(wireName: r'cheque')
  static const PendingPaymentReversalDtoPaymentMethodEnum cheque =
      _$pendingPaymentReversalDtoPaymentMethodEnum_cheque;
  @BuiltValueEnumConst(wireName: r'bank_transfer')
  static const PendingPaymentReversalDtoPaymentMethodEnum bankTransfer =
      _$pendingPaymentReversalDtoPaymentMethodEnum_bankTransfer;

  static Serializer<PendingPaymentReversalDtoPaymentMethodEnum>
  get serializer => _$pendingPaymentReversalDtoPaymentMethodEnumSerializer;

  const PendingPaymentReversalDtoPaymentMethodEnum._(String name) : super(name);

  static BuiltSet<PendingPaymentReversalDtoPaymentMethodEnum> get values =>
      _$pendingPaymentReversalDtoPaymentMethodEnumValues;
  static PendingPaymentReversalDtoPaymentMethodEnum valueOf(String name) =>
      _$pendingPaymentReversalDtoPaymentMethodEnumValueOf(name);
}

class PendingPaymentReversalDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'requested')
  static const PendingPaymentReversalDtoStatusEnum requested =
      _$pendingPaymentReversalDtoStatusEnum_requested;
  @BuiltValueEnumConst(wireName: r'applied')
  static const PendingPaymentReversalDtoStatusEnum applied =
      _$pendingPaymentReversalDtoStatusEnum_applied;
  @BuiltValueEnumConst(wireName: r'rejected')
  static const PendingPaymentReversalDtoStatusEnum rejected =
      _$pendingPaymentReversalDtoStatusEnum_rejected;

  static Serializer<PendingPaymentReversalDtoStatusEnum> get serializer =>
      _$pendingPaymentReversalDtoStatusEnumSerializer;

  const PendingPaymentReversalDtoStatusEnum._(String name) : super(name);

  static BuiltSet<PendingPaymentReversalDtoStatusEnum> get values =>
      _$pendingPaymentReversalDtoStatusEnumValues;
  static PendingPaymentReversalDtoStatusEnum valueOf(String name) =>
      _$pendingPaymentReversalDtoStatusEnumValueOf(name);
}
