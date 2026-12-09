//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'invoice_pdf_dto.g.dart';

/// InvoicePdfDto
///
/// Properties:
/// * [invoiceId]
@BuiltValue()
abstract class InvoicePdfDto
    implements Built<InvoicePdfDto, InvoicePdfDtoBuilder> {
  @BuiltValueField(wireName: r'invoiceId')
  String get invoiceId;

  InvoicePdfDto._();

  factory InvoicePdfDto([void updates(InvoicePdfDtoBuilder b)]) =
      _$InvoicePdfDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InvoicePdfDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InvoicePdfDto> get serializer =>
      _$InvoicePdfDtoSerializer();
}

class _$InvoicePdfDtoSerializer implements PrimitiveSerializer<InvoicePdfDto> {
  @override
  final Iterable<Type> types = const [InvoicePdfDto, _$InvoicePdfDto];

  @override
  final String wireName = r'InvoicePdfDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InvoicePdfDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'invoiceId';
    yield serializers.serialize(
      object.invoiceId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    InvoicePdfDto object, {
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
    required InvoicePdfDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'invoiceId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.invoiceId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InvoicePdfDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InvoicePdfDtoBuilder();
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
