//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'invoice_item_dto.g.dart';

/// InvoiceItemDto
///
/// Properties:
/// * [description] - Line item description
/// * [amount] - Exact decimal line item amount
/// * [feeProfileId] - Fee profile UUID for this line item
/// * [quantity] - Quantity
/// * [unitPrice] - Exact decimal unit price
@BuiltValue()
abstract class InvoiceItemDto
    implements Built<InvoiceItemDto, InvoiceItemDtoBuilder> {
  /// Line item description
  @BuiltValueField(wireName: r'description')
  String get description;

  /// Exact decimal line item amount
  @BuiltValueField(wireName: r'amount')
  String get amount;

  /// Fee profile UUID for this line item
  @BuiltValueField(wireName: r'fee_profile_id')
  String? get feeProfileId;

  /// Quantity
  @BuiltValueField(wireName: r'quantity')
  num? get quantity;

  /// Exact decimal unit price
  @BuiltValueField(wireName: r'unit_price')
  String? get unitPrice;

  InvoiceItemDto._();

  factory InvoiceItemDto([void updates(InvoiceItemDtoBuilder b)]) =
      _$InvoiceItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InvoiceItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InvoiceItemDto> get serializer =>
      _$InvoiceItemDtoSerializer();
}

class _$InvoiceItemDtoSerializer
    implements PrimitiveSerializer<InvoiceItemDto> {
  @override
  final Iterable<Type> types = const [InvoiceItemDto, _$InvoiceItemDto];

  @override
  final String wireName = r'InvoiceItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InvoiceItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'description';
    yield serializers.serialize(
      object.description,
      specifiedType: const FullType(String),
    );
    yield r'amount';
    yield serializers.serialize(
      object.amount,
      specifiedType: const FullType(String),
    );
    if (object.feeProfileId != null) {
      yield r'fee_profile_id';
      yield serializers.serialize(
        object.feeProfileId,
        specifiedType: const FullType(String),
      );
    }
    if (object.quantity != null) {
      yield r'quantity';
      yield serializers.serialize(
        object.quantity,
        specifiedType: const FullType(num),
      );
    }
    if (object.unitPrice != null) {
      yield r'unit_price';
      yield serializers.serialize(
        object.unitPrice,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    InvoiceItemDto object, {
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
    required InvoiceItemDtoBuilder result,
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
        case r'amount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.amount = valueDes;
          break;
        case r'fee_profile_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.feeProfileId = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InvoiceItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InvoiceItemDtoBuilder();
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
