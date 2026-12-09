//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'payment_reversal_response_dto.g.dart';

/// PaymentReversalResponseDto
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
@BuiltValue()
abstract class PaymentReversalResponseDto
    implements
        Built<PaymentReversalResponseDto, PaymentReversalResponseDtoBuilder> {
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
  PaymentReversalResponseDtoPaymentMethodEnum get paymentMethod;
  // enum paymentMethodEnum {  cash,  cheque,  bank_transfer,  };

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'status')
  PaymentReversalResponseDtoStatusEnum get status;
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

  PaymentReversalResponseDto._();

  factory PaymentReversalResponseDto([
    void updates(PaymentReversalResponseDtoBuilder b),
  ]) = _$PaymentReversalResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PaymentReversalResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PaymentReversalResponseDto> get serializer =>
      _$PaymentReversalResponseDtoSerializer();
}

class _$PaymentReversalResponseDtoSerializer
    implements PrimitiveSerializer<PaymentReversalResponseDto> {
  @override
  final Iterable<Type> types = const [
    PaymentReversalResponseDto,
    _$PaymentReversalResponseDto,
  ];

  @override
  final String wireName = r'PaymentReversalResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PaymentReversalResponseDto object, {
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
      specifiedType: const FullType(
        PaymentReversalResponseDtoPaymentMethodEnum,
      ),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(PaymentReversalResponseDtoStatusEnum),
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
  }

  @override
  Object serialize(
    Serializers serializers,
    PaymentReversalResponseDto object, {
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
    required PaymentReversalResponseDtoBuilder result,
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
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.organizationId = valueDes;
          break;
        case r'payment_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.paymentId = valueDes;
          break;
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'amount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.amount = valueDes;
          break;
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currency = valueDes;
          break;
        case r'payment_method':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PaymentReversalResponseDtoPaymentMethodEnum,
                    ),
                  )
                  as PaymentReversalResponseDtoPaymentMethodEnum;
          result.paymentMethod = valueDes;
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
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PaymentReversalResponseDtoStatusEnum,
                    ),
                  )
                  as PaymentReversalResponseDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'idempotency_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.idempotencyKey = valueDes;
          break;
        case r'request_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.requestDigest = valueDes;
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
        case r'decided_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.decidedBy = valueDes;
          break;
        case r'decided_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.decidedAt = valueDes;
          break;
        case r'decision_note':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.decisionNote = valueDes;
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
  PaymentReversalResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PaymentReversalResponseDtoBuilder();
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

class PaymentReversalResponseDtoPaymentMethodEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'cash')
  static const PaymentReversalResponseDtoPaymentMethodEnum cash =
      _$paymentReversalResponseDtoPaymentMethodEnum_cash;
  @BuiltValueEnumConst(wireName: r'cheque')
  static const PaymentReversalResponseDtoPaymentMethodEnum cheque =
      _$paymentReversalResponseDtoPaymentMethodEnum_cheque;
  @BuiltValueEnumConst(wireName: r'bank_transfer')
  static const PaymentReversalResponseDtoPaymentMethodEnum bankTransfer =
      _$paymentReversalResponseDtoPaymentMethodEnum_bankTransfer;

  static Serializer<PaymentReversalResponseDtoPaymentMethodEnum>
  get serializer => _$paymentReversalResponseDtoPaymentMethodEnumSerializer;

  const PaymentReversalResponseDtoPaymentMethodEnum._(String name)
    : super(name);

  static BuiltSet<PaymentReversalResponseDtoPaymentMethodEnum> get values =>
      _$paymentReversalResponseDtoPaymentMethodEnumValues;
  static PaymentReversalResponseDtoPaymentMethodEnum valueOf(String name) =>
      _$paymentReversalResponseDtoPaymentMethodEnumValueOf(name);
}

class PaymentReversalResponseDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'requested')
  static const PaymentReversalResponseDtoStatusEnum requested =
      _$paymentReversalResponseDtoStatusEnum_requested;
  @BuiltValueEnumConst(wireName: r'applied')
  static const PaymentReversalResponseDtoStatusEnum applied =
      _$paymentReversalResponseDtoStatusEnum_applied;
  @BuiltValueEnumConst(wireName: r'rejected')
  static const PaymentReversalResponseDtoStatusEnum rejected =
      _$paymentReversalResponseDtoStatusEnum_rejected;

  static Serializer<PaymentReversalResponseDtoStatusEnum> get serializer =>
      _$paymentReversalResponseDtoStatusEnumSerializer;

  const PaymentReversalResponseDtoStatusEnum._(String name) : super(name);

  static BuiltSet<PaymentReversalResponseDtoStatusEnum> get values =>
      _$paymentReversalResponseDtoStatusEnumValues;
  static PaymentReversalResponseDtoStatusEnum valueOf(String name) =>
      _$paymentReversalResponseDtoStatusEnumValueOf(name);
}
