//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_full_refund_dto.g.dart';

/// CreateFullRefundDto
///
/// Properties:
/// * [paymentId] - UUID of the payment to refund in full
/// * [reason] - Reason for the refund
@BuiltValue()
abstract class CreateFullRefundDto
    implements Built<CreateFullRefundDto, CreateFullRefundDtoBuilder> {
  /// UUID of the payment to refund in full
  @BuiltValueField(wireName: r'payment_id')
  String get paymentId;

  /// Reason for the refund
  @BuiltValueField(wireName: r'reason')
  String get reason;

  CreateFullRefundDto._();

  factory CreateFullRefundDto([void updates(CreateFullRefundDtoBuilder b)]) =
      _$CreateFullRefundDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateFullRefundDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateFullRefundDto> get serializer =>
      _$CreateFullRefundDtoSerializer();
}

class _$CreateFullRefundDtoSerializer
    implements PrimitiveSerializer<CreateFullRefundDto> {
  @override
  final Iterable<Type> types = const [
    CreateFullRefundDto,
    _$CreateFullRefundDto,
  ];

  @override
  final String wireName = r'CreateFullRefundDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateFullRefundDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'payment_id';
    yield serializers.serialize(
      object.paymentId,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateFullRefundDto object, {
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
    required CreateFullRefundDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'payment_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.paymentId = valueDes;
          break;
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
  CreateFullRefundDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateFullRefundDtoBuilder();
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
