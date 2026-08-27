//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'financial_invoice_item_response_dto.g.dart';

/// FinancialInvoiceItemResponseDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [invoiceId]
/// * [feeStructureId]
/// * [description]
/// * [quantity]
/// * [unitPrice]
/// * [amount]
/// * [createdAt]
/// * [updatedAt]
@BuiltValue()
abstract class FinancialInvoiceItemResponseDto
    implements
        Built<
          FinancialInvoiceItemResponseDto,
          FinancialInvoiceItemResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'invoice_id')
  String get invoiceId;

  @BuiltValueField(wireName: r'fee_structure_id')
  JsonObject? get feeStructureId;

  @BuiltValueField(wireName: r'description')
  String get description;

  @BuiltValueField(wireName: r'quantity')
  int? get quantity;

  @BuiltValueField(wireName: r'unit_price')
  String get unitPrice;

  @BuiltValueField(wireName: r'amount')
  String? get amount;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime? get updatedAt;

  FinancialInvoiceItemResponseDto._();

  factory FinancialInvoiceItemResponseDto([
    void updates(FinancialInvoiceItemResponseDtoBuilder b),
  ]) = _$FinancialInvoiceItemResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinancialInvoiceItemResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinancialInvoiceItemResponseDto> get serializer =>
      _$FinancialInvoiceItemResponseDtoSerializer();
}

class _$FinancialInvoiceItemResponseDtoSerializer
    implements PrimitiveSerializer<FinancialInvoiceItemResponseDto> {
  @override
  final Iterable<Type> types = const [
    FinancialInvoiceItemResponseDto,
    _$FinancialInvoiceItemResponseDto,
  ];

  @override
  final String wireName = r'FinancialInvoiceItemResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinancialInvoiceItemResponseDto object, {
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
    yield r'invoice_id';
    yield serializers.serialize(
      object.invoiceId,
      specifiedType: const FullType(String),
    );
    yield r'fee_structure_id';
    yield object.feeStructureId == null
        ? null
        : serializers.serialize(
            object.feeStructureId,
            specifiedType: const FullType.nullable(JsonObject),
          );
    yield r'description';
    yield serializers.serialize(
      object.description,
      specifiedType: const FullType(String),
    );
    yield r'quantity';
    yield object.quantity == null
        ? null
        : serializers.serialize(
            object.quantity,
            specifiedType: const FullType.nullable(int),
          );
    yield r'unit_price';
    yield serializers.serialize(
      object.unitPrice,
      specifiedType: const FullType(String),
    );
    yield r'amount';
    yield object.amount == null
        ? null
        : serializers.serialize(
            object.amount,
            specifiedType: const FullType.nullable(String),
          );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'updated_at';
    yield object.updatedAt == null
        ? null
        : serializers.serialize(
            object.updatedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinancialInvoiceItemResponseDto object, {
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
    required FinancialInvoiceItemResponseDtoBuilder result,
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
        case r'invoice_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.invoiceId = valueDes;
          break;
        case r'fee_structure_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(JsonObject),
                  )
                  as JsonObject?;
          if (valueDes == null) continue;
          result.feeStructureId = valueDes;
          break;
        case r'description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.description = valueDes;
          break;
        case r'quantity':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(int),
                  )
                  as int?;
          if (valueDes == null) continue;
          result.quantity = valueDes;
          break;
        case r'unit_price':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.unitPrice = valueDes;
          break;
        case r'amount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.amount = valueDes;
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
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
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
  FinancialInvoiceItemResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinancialInvoiceItemResponseDtoBuilder();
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
