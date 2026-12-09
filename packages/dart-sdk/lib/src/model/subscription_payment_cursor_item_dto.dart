//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'subscription_payment_cursor_item_dto.g.dart';

/// SubscriptionPaymentCursorItemDto
///
/// Properties:
/// * [id]
/// * [invoiceId]
/// * [tenantId]
/// * [amount]
/// * [currency]
/// * [method]
/// * [status]
/// * [transactionId]
/// * [processedAt]
/// * [createdAt]
@BuiltValue()
abstract class SubscriptionPaymentCursorItemDto
    implements
        Built<
          SubscriptionPaymentCursorItemDto,
          SubscriptionPaymentCursorItemDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'invoice_id')
  String? get invoiceId;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'amount')
  String get amount;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'method')
  String? get method;

  @BuiltValueField(wireName: r'status')
  String get status;

  @BuiltValueField(wireName: r'transaction_id')
  String? get transactionId;

  @BuiltValueField(wireName: r'processed_at')
  DateTime? get processedAt;

  @BuiltValueField(wireName: r'created_at')
  DateTime? get createdAt;

  SubscriptionPaymentCursorItemDto._();

  factory SubscriptionPaymentCursorItemDto([
    void updates(SubscriptionPaymentCursorItemDtoBuilder b),
  ]) = _$SubscriptionPaymentCursorItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SubscriptionPaymentCursorItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SubscriptionPaymentCursorItemDto> get serializer =>
      _$SubscriptionPaymentCursorItemDtoSerializer();
}

class _$SubscriptionPaymentCursorItemDtoSerializer
    implements PrimitiveSerializer<SubscriptionPaymentCursorItemDto> {
  @override
  final Iterable<Type> types = const [
    SubscriptionPaymentCursorItemDto,
    _$SubscriptionPaymentCursorItemDto,
  ];

  @override
  final String wireName = r'SubscriptionPaymentCursorItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SubscriptionPaymentCursorItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'invoice_id';
    yield object.invoiceId == null
        ? null
        : serializers.serialize(
            object.invoiceId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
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
    yield r'method';
    yield object.method == null
        ? null
        : serializers.serialize(
            object.method,
            specifiedType: const FullType.nullable(String),
          );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(String),
    );
    if (object.transactionId != null) {
      yield r'transaction_id';
      yield serializers.serialize(
        object.transactionId,
        specifiedType: const FullType(String),
      );
    }
    yield r'processed_at';
    yield object.processedAt == null
        ? null
        : serializers.serialize(
            object.processedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'created_at';
    yield object.createdAt == null
        ? null
        : serializers.serialize(
            object.createdAt,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    SubscriptionPaymentCursorItemDto object, {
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
    required SubscriptionPaymentCursorItemDtoBuilder result,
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
        case r'invoice_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.invoiceId = valueDes;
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
        case r'method':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.method = valueDes;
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
        case r'transaction_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.transactionId = valueDes;
          break;
        case r'processed_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.processedAt = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SubscriptionPaymentCursorItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SubscriptionPaymentCursorItemDtoBuilder();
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
