//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'subscription_invoice_cursor_item_dto.g.dart';

/// SubscriptionInvoiceCursorItemDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [invoiceNumber]
/// * [amount]
/// * [currency]
/// * [status]
/// * [dueDate]
/// * [paidDate]
/// * [createdAt]
/// * [billingPeriodStart]
/// * [billingPeriodEnd]
@BuiltValue()
abstract class SubscriptionInvoiceCursorItemDto
    implements
        Built<
          SubscriptionInvoiceCursorItemDto,
          SubscriptionInvoiceCursorItemDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'invoice_number')
  String get invoiceNumber;

  @BuiltValueField(wireName: r'amount')
  String get amount;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'status')
  String get status;

  @BuiltValueField(wireName: r'due_date')
  DateTime? get dueDate;

  @BuiltValueField(wireName: r'paid_date')
  DateTime? get paidDate;

  @BuiltValueField(wireName: r'created_at')
  DateTime? get createdAt;

  @BuiltValueField(wireName: r'billing_period_start')
  DateTime? get billingPeriodStart;

  @BuiltValueField(wireName: r'billing_period_end')
  DateTime? get billingPeriodEnd;

  SubscriptionInvoiceCursorItemDto._();

  factory SubscriptionInvoiceCursorItemDto([
    void updates(SubscriptionInvoiceCursorItemDtoBuilder b),
  ]) = _$SubscriptionInvoiceCursorItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SubscriptionInvoiceCursorItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SubscriptionInvoiceCursorItemDto> get serializer =>
      _$SubscriptionInvoiceCursorItemDtoSerializer();
}

class _$SubscriptionInvoiceCursorItemDtoSerializer
    implements PrimitiveSerializer<SubscriptionInvoiceCursorItemDto> {
  @override
  final Iterable<Type> types = const [
    SubscriptionInvoiceCursorItemDto,
    _$SubscriptionInvoiceCursorItemDto,
  ];

  @override
  final String wireName = r'SubscriptionInvoiceCursorItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SubscriptionInvoiceCursorItemDto object, {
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
    yield r'invoice_number';
    yield serializers.serialize(
      object.invoiceNumber,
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
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(String),
    );
    yield r'due_date';
    yield object.dueDate == null
        ? null
        : serializers.serialize(
            object.dueDate,
            specifiedType: const FullType.nullable(DateTime),
          );
    if (object.paidDate != null) {
      yield r'paid_date';
      yield serializers.serialize(
        object.paidDate,
        specifiedType: const FullType.nullable(DateTime),
      );
    }
    if (object.createdAt != null) {
      yield r'created_at';
      yield serializers.serialize(
        object.createdAt,
        specifiedType: const FullType.nullable(DateTime),
      );
    }
    yield r'billing_period_start';
    yield object.billingPeriodStart == null
        ? null
        : serializers.serialize(
            object.billingPeriodStart,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'billing_period_end';
    yield object.billingPeriodEnd == null
        ? null
        : serializers.serialize(
            object.billingPeriodEnd,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    SubscriptionInvoiceCursorItemDto object, {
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
    required SubscriptionInvoiceCursorItemDtoBuilder result,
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
        case r'invoice_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.invoiceNumber = valueDes;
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
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.status = valueDes;
          break;
        case r'due_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.dueDate = valueDes;
          break;
        case r'paid_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.paidDate = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.createdAt = valueDes;
          break;
        case r'billing_period_start':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.billingPeriodStart = valueDes;
          break;
        case r'billing_period_end':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.billingPeriodEnd = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SubscriptionInvoiceCursorItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SubscriptionInvoiceCursorItemDtoBuilder();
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
