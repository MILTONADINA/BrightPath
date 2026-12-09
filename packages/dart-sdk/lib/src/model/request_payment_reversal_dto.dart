//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'request_payment_reversal_dto.g.dart';

/// RequestPaymentReversalDto
///
/// Properties:
/// * [reason] - Why the payment is being reversed (mis-recorded payment, or a cheque or transfer returned by the bank)
@BuiltValue()
abstract class RequestPaymentReversalDto
    implements
        Built<RequestPaymentReversalDto, RequestPaymentReversalDtoBuilder> {
  /// Why the payment is being reversed (mis-recorded payment, or a cheque or transfer returned by the bank)
  @BuiltValueField(wireName: r'reason')
  String get reason;

  RequestPaymentReversalDto._();

  factory RequestPaymentReversalDto([
    void updates(RequestPaymentReversalDtoBuilder b),
  ]) = _$RequestPaymentReversalDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RequestPaymentReversalDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RequestPaymentReversalDto> get serializer =>
      _$RequestPaymentReversalDtoSerializer();
}

class _$RequestPaymentReversalDtoSerializer
    implements PrimitiveSerializer<RequestPaymentReversalDto> {
  @override
  final Iterable<Type> types = const [
    RequestPaymentReversalDto,
    _$RequestPaymentReversalDto,
  ];

  @override
  final String wireName = r'RequestPaymentReversalDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RequestPaymentReversalDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RequestPaymentReversalDto object, {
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
    required RequestPaymentReversalDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RequestPaymentReversalDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RequestPaymentReversalDtoBuilder();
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
