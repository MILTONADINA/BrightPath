//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'match_payment_dto.g.dart';

/// MatchPaymentDto
///
/// Properties:
/// * [paymentId] - Payment ID to match
/// * [invoiceId] - Invoice ID to apply the payment to
@BuiltValue()
abstract class MatchPaymentDto
    implements Built<MatchPaymentDto, MatchPaymentDtoBuilder> {
  /// Payment ID to match
  @BuiltValueField(wireName: r'paymentId')
  String get paymentId;

  /// Invoice ID to apply the payment to
  @BuiltValueField(wireName: r'invoiceId')
  String get invoiceId;

  MatchPaymentDto._();

  factory MatchPaymentDto([void updates(MatchPaymentDtoBuilder b)]) =
      _$MatchPaymentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(MatchPaymentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<MatchPaymentDto> get serializer =>
      _$MatchPaymentDtoSerializer();
}

class _$MatchPaymentDtoSerializer
    implements PrimitiveSerializer<MatchPaymentDto> {
  @override
  final Iterable<Type> types = const [MatchPaymentDto, _$MatchPaymentDto];

  @override
  final String wireName = r'MatchPaymentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    MatchPaymentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'paymentId';
    yield serializers.serialize(
      object.paymentId,
      specifiedType: const FullType(String),
    );
    yield r'invoiceId';
    yield serializers.serialize(
      object.invoiceId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    MatchPaymentDto object, {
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
    required MatchPaymentDtoBuilder result,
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
  MatchPaymentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = MatchPaymentDtoBuilder();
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
