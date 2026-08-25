//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'receipt_email_dto.g.dart';

/// ReceiptEmailDto
///
/// Properties:
/// * [paymentId]
/// * [recipientEmail]
@BuiltValue()
abstract class ReceiptEmailDto
    implements Built<ReceiptEmailDto, ReceiptEmailDtoBuilder> {
  @BuiltValueField(wireName: r'paymentId')
  String get paymentId;

  @BuiltValueField(wireName: r'recipientEmail')
  String get recipientEmail;

  ReceiptEmailDto._();

  factory ReceiptEmailDto([void updates(ReceiptEmailDtoBuilder b)]) =
      _$ReceiptEmailDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ReceiptEmailDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ReceiptEmailDto> get serializer =>
      _$ReceiptEmailDtoSerializer();
}

class _$ReceiptEmailDtoSerializer
    implements PrimitiveSerializer<ReceiptEmailDto> {
  @override
  final Iterable<Type> types = const [ReceiptEmailDto, _$ReceiptEmailDto];

  @override
  final String wireName = r'ReceiptEmailDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ReceiptEmailDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'paymentId';
    yield serializers.serialize(
      object.paymentId,
      specifiedType: const FullType(String),
    );
    yield r'recipientEmail';
    yield serializers.serialize(
      object.recipientEmail,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ReceiptEmailDto object, {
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
    required ReceiptEmailDtoBuilder result,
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
        case r'recipientEmail':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recipientEmail = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ReceiptEmailDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ReceiptEmailDtoBuilder();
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
