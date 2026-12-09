//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'payment_invoice_summary_dto.g.dart';

/// PaymentInvoiceSummaryDto
///
/// Properties:
/// * [id]
/// * [invoiceNumber]
@BuiltValue()
abstract class PaymentInvoiceSummaryDto
    implements
        Built<PaymentInvoiceSummaryDto, PaymentInvoiceSummaryDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'invoice_number')
  String get invoiceNumber;

  PaymentInvoiceSummaryDto._();

  factory PaymentInvoiceSummaryDto([
    void updates(PaymentInvoiceSummaryDtoBuilder b),
  ]) = _$PaymentInvoiceSummaryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PaymentInvoiceSummaryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PaymentInvoiceSummaryDto> get serializer =>
      _$PaymentInvoiceSummaryDtoSerializer();
}

class _$PaymentInvoiceSummaryDtoSerializer
    implements PrimitiveSerializer<PaymentInvoiceSummaryDto> {
  @override
  final Iterable<Type> types = const [
    PaymentInvoiceSummaryDto,
    _$PaymentInvoiceSummaryDto,
  ];

  @override
  final String wireName = r'PaymentInvoiceSummaryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PaymentInvoiceSummaryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'invoice_number';
    yield serializers.serialize(
      object.invoiceNumber,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PaymentInvoiceSummaryDto object, {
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
    required PaymentInvoiceSummaryDtoBuilder result,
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
        case r'invoice_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.invoiceNumber = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PaymentInvoiceSummaryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PaymentInvoiceSummaryDtoBuilder();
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
