//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_refund_dto.g.dart';

/// CreateRefundDto
///
/// Properties:
/// * [paymentId] - UUID of the payment to refund
/// * [amount] - Refund amount (minimum 0.01, maximum 10,000,000)
/// * [reason] - Reason for the refund
/// * [refundMethod] - Refund method
@BuiltValue()
abstract class CreateRefundDto
    implements Built<CreateRefundDto, CreateRefundDtoBuilder> {
  /// UUID of the payment to refund
  @BuiltValueField(wireName: r'payment_id')
  String get paymentId;

  /// Refund amount (minimum 0.01, maximum 10,000,000)
  @BuiltValueField(wireName: r'amount')
  String get amount;

  /// Reason for the refund
  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Refund method
  @BuiltValueField(wireName: r'refund_method')
  CreateRefundDtoRefundMethodEnum? get refundMethod;
  // enum refundMethodEnum {  mpesa,  bank_transfer,  cash,  credit_note,  };

  CreateRefundDto._();

  factory CreateRefundDto([void updates(CreateRefundDtoBuilder b)]) =
      _$CreateRefundDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateRefundDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateRefundDto> get serializer =>
      _$CreateRefundDtoSerializer();
}

class _$CreateRefundDtoSerializer
    implements PrimitiveSerializer<CreateRefundDto> {
  @override
  final Iterable<Type> types = const [CreateRefundDto, _$CreateRefundDto];

  @override
  final String wireName = r'CreateRefundDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateRefundDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'payment_id';
    yield serializers.serialize(
      object.paymentId,
      specifiedType: const FullType(String),
    );
    yield r'amount';
    yield serializers.serialize(
      object.amount,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    if (object.refundMethod != null) {
      yield r'refund_method';
      yield serializers.serialize(
        object.refundMethod,
        specifiedType: const FullType(CreateRefundDtoRefundMethodEnum),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateRefundDto object, {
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
    required CreateRefundDtoBuilder result,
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
        case r'amount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.amount = valueDes;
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
        case r'refund_method':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateRefundDtoRefundMethodEnum,
                    ),
                  )
                  as CreateRefundDtoRefundMethodEnum;
          result.refundMethod = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateRefundDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateRefundDtoBuilder();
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

class CreateRefundDtoRefundMethodEnum extends EnumClass {
  /// Refund method
  @BuiltValueEnumConst(wireName: r'mpesa')
  static const CreateRefundDtoRefundMethodEnum mpesa =
      _$createRefundDtoRefundMethodEnum_mpesa;

  /// Refund method
  @BuiltValueEnumConst(wireName: r'bank_transfer')
  static const CreateRefundDtoRefundMethodEnum bankTransfer =
      _$createRefundDtoRefundMethodEnum_bankTransfer;

  /// Refund method
  @BuiltValueEnumConst(wireName: r'cash')
  static const CreateRefundDtoRefundMethodEnum cash =
      _$createRefundDtoRefundMethodEnum_cash;

  /// Refund method
  @BuiltValueEnumConst(wireName: r'credit_note')
  static const CreateRefundDtoRefundMethodEnum creditNote =
      _$createRefundDtoRefundMethodEnum_creditNote;

  static Serializer<CreateRefundDtoRefundMethodEnum> get serializer =>
      _$createRefundDtoRefundMethodEnumSerializer;

  const CreateRefundDtoRefundMethodEnum._(String name) : super(name);

  static BuiltSet<CreateRefundDtoRefundMethodEnum> get values =>
      _$createRefundDtoRefundMethodEnumValues;
  static CreateRefundDtoRefundMethodEnum valueOf(String name) =>
      _$createRefundDtoRefundMethodEnumValueOf(name);
}
