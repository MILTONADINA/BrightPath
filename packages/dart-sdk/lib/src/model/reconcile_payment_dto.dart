//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'reconcile_payment_dto.g.dart';

/// ReconcilePaymentDto
///
/// Properties:
/// * [paymentId] - Payment ID to reconcile
/// * [invoiceId] - Invoice ID to apply payment to
/// * [amount] - Amount to reconcile
@BuiltValue()
abstract class ReconcilePaymentDto
    implements Built<ReconcilePaymentDto, ReconcilePaymentDtoBuilder> {
  /// Payment ID to reconcile
  @BuiltValueField(wireName: r'paymentId')
  String get paymentId;

  /// Invoice ID to apply payment to
  @BuiltValueField(wireName: r'invoiceId')
  String get invoiceId;

  /// Amount to reconcile
  @BuiltValueField(wireName: r'amount')
  String get amount;

  ReconcilePaymentDto._();

  factory ReconcilePaymentDto([void updates(ReconcilePaymentDtoBuilder b)]) =
      _$ReconcilePaymentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ReconcilePaymentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ReconcilePaymentDto> get serializer =>
      _$ReconcilePaymentDtoSerializer();
}

class _$ReconcilePaymentDtoSerializer
    implements PrimitiveSerializer<ReconcilePaymentDto> {
  @override
  final Iterable<Type> types = const [
    ReconcilePaymentDto,
    _$ReconcilePaymentDto,
  ];

  @override
  final String wireName = r'ReconcilePaymentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ReconcilePaymentDto object, {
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
    yield r'amount';
    yield serializers.serialize(
      object.amount,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ReconcilePaymentDto object, {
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
    required ReconcilePaymentDtoBuilder result,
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
        case r'amount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.amount = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ReconcilePaymentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ReconcilePaymentDtoBuilder();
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
