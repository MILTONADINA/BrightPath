//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'receipt_pdf_dto.g.dart';

/// ReceiptPdfDto
///
/// Properties:
/// * [paymentId]
@BuiltValue()
abstract class ReceiptPdfDto
    implements Built<ReceiptPdfDto, ReceiptPdfDtoBuilder> {
  @BuiltValueField(wireName: r'paymentId')
  String get paymentId;

  ReceiptPdfDto._();

  factory ReceiptPdfDto([void updates(ReceiptPdfDtoBuilder b)]) =
      _$ReceiptPdfDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ReceiptPdfDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ReceiptPdfDto> get serializer =>
      _$ReceiptPdfDtoSerializer();
}

class _$ReceiptPdfDtoSerializer implements PrimitiveSerializer<ReceiptPdfDto> {
  @override
  final Iterable<Type> types = const [ReceiptPdfDto, _$ReceiptPdfDto];

  @override
  final String wireName = r'ReceiptPdfDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ReceiptPdfDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'paymentId';
    yield serializers.serialize(
      object.paymentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ReceiptPdfDto object, {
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
    required ReceiptPdfDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'paymentId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.paymentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ReceiptPdfDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ReceiptPdfDtoBuilder();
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
