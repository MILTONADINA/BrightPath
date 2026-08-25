//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'overage_invoice_item_dto.g.dart';

/// OverageInvoiceItemDto
///
/// Properties:
/// * [description] - Line item description
/// * [quantity] - Quantity
/// * [unitPrice] - Exact decimal unit price
/// * [amount] - Extended line total
@BuiltValue()
abstract class OverageInvoiceItemDto
    implements Built<OverageInvoiceItemDto, OverageInvoiceItemDtoBuilder> {
  /// Line item description
  @BuiltValueField(wireName: r'description')
  String get description;

  /// Quantity
  @BuiltValueField(wireName: r'quantity')
  num get quantity;

  /// Exact decimal unit price
  @BuiltValueField(wireName: r'unit_price')
  String get unitPrice;

  /// Extended line total
  @BuiltValueField(wireName: r'amount')
  String get amount;

  OverageInvoiceItemDto._();

  factory OverageInvoiceItemDto([
    void updates(OverageInvoiceItemDtoBuilder b),
  ]) = _$OverageInvoiceItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(OverageInvoiceItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<OverageInvoiceItemDto> get serializer =>
      _$OverageInvoiceItemDtoSerializer();
}

class _$OverageInvoiceItemDtoSerializer
    implements PrimitiveSerializer<OverageInvoiceItemDto> {
  @override
  final Iterable<Type> types = const [
    OverageInvoiceItemDto,
    _$OverageInvoiceItemDto,
  ];

  @override
  final String wireName = r'OverageInvoiceItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    OverageInvoiceItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'description';
    yield serializers.serialize(
      object.description,
      specifiedType: const FullType(String),
    );
    yield r'quantity';
    yield serializers.serialize(
      object.quantity,
      specifiedType: const FullType(num),
    );
    yield r'unit_price';
    yield serializers.serialize(
      object.unitPrice,
      specifiedType: const FullType(String),
    );
    yield r'amount';
    yield serializers.serialize(
      object.amount,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    OverageInvoiceItemDto object, {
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
    required OverageInvoiceItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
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
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.amount = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  OverageInvoiceItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = OverageInvoiceItemDtoBuilder();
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
