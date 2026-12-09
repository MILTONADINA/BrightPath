//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'platform_subscription_invoice_row_response_dto.g.dart';

/// PlatformSubscriptionInvoiceRowResponseDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [tenantName]
/// * [invoiceNumber]
/// * [amount] - Exact invoice total; never a JSON number
/// * [currency]
/// * [status]
/// * [dueDate]
/// * [paidDate]
@BuiltValue()
abstract class PlatformSubscriptionInvoiceRowResponseDto
    implements
        Built<
          PlatformSubscriptionInvoiceRowResponseDto,
          PlatformSubscriptionInvoiceRowResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'tenant_name')
  String get tenantName;

  @BuiltValueField(wireName: r'invoice_number')
  String get invoiceNumber;

  /// Exact invoice total; never a JSON number
  @BuiltValueField(wireName: r'amount')
  String get amount;

  @BuiltValueField(wireName: r'currency')
  String? get currency;

  @BuiltValueField(wireName: r'status')
  PlatformSubscriptionInvoiceRowResponseDtoStatusEnum get status;
  // enum statusEnum {  paid,  cancelled,  overdue,  pending,  };

  @BuiltValueField(wireName: r'due_date')
  DateTime get dueDate;

  @BuiltValueField(wireName: r'paid_date')
  DateTime? get paidDate;

  PlatformSubscriptionInvoiceRowResponseDto._();

  factory PlatformSubscriptionInvoiceRowResponseDto([
    void updates(PlatformSubscriptionInvoiceRowResponseDtoBuilder b),
  ]) = _$PlatformSubscriptionInvoiceRowResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlatformSubscriptionInvoiceRowResponseDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlatformSubscriptionInvoiceRowResponseDto> get serializer =>
      _$PlatformSubscriptionInvoiceRowResponseDtoSerializer();
}

class _$PlatformSubscriptionInvoiceRowResponseDtoSerializer
    implements PrimitiveSerializer<PlatformSubscriptionInvoiceRowResponseDto> {
  @override
  final Iterable<Type> types = const [
    PlatformSubscriptionInvoiceRowResponseDto,
    _$PlatformSubscriptionInvoiceRowResponseDto,
  ];

  @override
  final String wireName = r'PlatformSubscriptionInvoiceRowResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlatformSubscriptionInvoiceRowResponseDto object, {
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
    yield r'tenant_name';
    yield serializers.serialize(
      object.tenantName,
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
    yield object.currency == null
        ? null
        : serializers.serialize(
            object.currency,
            specifiedType: const FullType.nullable(String),
          );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(
        PlatformSubscriptionInvoiceRowResponseDtoStatusEnum,
      ),
    );
    yield r'due_date';
    yield serializers.serialize(
      object.dueDate,
      specifiedType: const FullType(DateTime),
    );
    if (object.paidDate != null) {
      yield r'paid_date';
      yield serializers.serialize(
        object.paidDate,
        specifiedType: const FullType(DateTime),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    PlatformSubscriptionInvoiceRowResponseDto object, {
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
    required PlatformSubscriptionInvoiceRowResponseDtoBuilder result,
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
        case r'tenant_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantName = valueDes;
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
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.currency = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PlatformSubscriptionInvoiceRowResponseDtoStatusEnum,
                    ),
                  )
                  as PlatformSubscriptionInvoiceRowResponseDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'due_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.dueDate = valueDes;
          break;
        case r'paid_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.paidDate = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PlatformSubscriptionInvoiceRowResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlatformSubscriptionInvoiceRowResponseDtoBuilder();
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

class PlatformSubscriptionInvoiceRowResponseDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'paid')
  static const PlatformSubscriptionInvoiceRowResponseDtoStatusEnum paid =
      _$platformSubscriptionInvoiceRowResponseDtoStatusEnum_paid;
  @BuiltValueEnumConst(wireName: r'cancelled')
  static const PlatformSubscriptionInvoiceRowResponseDtoStatusEnum cancelled =
      _$platformSubscriptionInvoiceRowResponseDtoStatusEnum_cancelled;
  @BuiltValueEnumConst(wireName: r'overdue')
  static const PlatformSubscriptionInvoiceRowResponseDtoStatusEnum overdue =
      _$platformSubscriptionInvoiceRowResponseDtoStatusEnum_overdue;
  @BuiltValueEnumConst(wireName: r'pending')
  static const PlatformSubscriptionInvoiceRowResponseDtoStatusEnum pending =
      _$platformSubscriptionInvoiceRowResponseDtoStatusEnum_pending;

  static Serializer<PlatformSubscriptionInvoiceRowResponseDtoStatusEnum>
  get serializer =>
      _$platformSubscriptionInvoiceRowResponseDtoStatusEnumSerializer;

  const PlatformSubscriptionInvoiceRowResponseDtoStatusEnum._(String name)
    : super(name);

  static BuiltSet<PlatformSubscriptionInvoiceRowResponseDtoStatusEnum>
  get values => _$platformSubscriptionInvoiceRowResponseDtoStatusEnumValues;
  static PlatformSubscriptionInvoiceRowResponseDtoStatusEnum valueOf(
    String name,
  ) => _$platformSubscriptionInvoiceRowResponseDtoStatusEnumValueOf(name);
}
