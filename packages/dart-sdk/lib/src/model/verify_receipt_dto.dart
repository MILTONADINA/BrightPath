//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'verify_receipt_dto.g.dart';

/// VerifyReceiptDto
///
/// Properties:
/// * [receiptNumber] - Receipt number to verify for uniqueness
@BuiltValue()
abstract class VerifyReceiptDto
    implements Built<VerifyReceiptDto, VerifyReceiptDtoBuilder> {
  /// Receipt number to verify for uniqueness
  @BuiltValueField(wireName: r'receipt_number')
  String get receiptNumber;

  VerifyReceiptDto._();

  factory VerifyReceiptDto([void updates(VerifyReceiptDtoBuilder b)]) =
      _$VerifyReceiptDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(VerifyReceiptDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<VerifyReceiptDto> get serializer =>
      _$VerifyReceiptDtoSerializer();
}

class _$VerifyReceiptDtoSerializer
    implements PrimitiveSerializer<VerifyReceiptDto> {
  @override
  final Iterable<Type> types = const [VerifyReceiptDto, _$VerifyReceiptDto];

  @override
  final String wireName = r'VerifyReceiptDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    VerifyReceiptDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'receipt_number';
    yield serializers.serialize(
      object.receiptNumber,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    VerifyReceiptDto object, {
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
    required VerifyReceiptDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'receipt_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.receiptNumber = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  VerifyReceiptDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = VerifyReceiptDtoBuilder();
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
