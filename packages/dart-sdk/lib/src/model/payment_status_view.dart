//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'payment_status_view.g.dart';

/// PaymentStatusView
///
/// Properties:
/// * [reference] - The identity initiation returned
/// * [paymentId]
/// * [method]
/// * [status] - The stored status; never asked of a provider
/// * [receiptNumber]
/// * [initiatedAt]
/// * [updatedAt]
@BuiltValue()
abstract class PaymentStatusView
    implements Built<PaymentStatusView, PaymentStatusViewBuilder> {
  /// The identity initiation returned
  @BuiltValueField(wireName: r'reference')
  String get reference;

  @BuiltValueField(wireName: r'payment_id')
  String get paymentId;

  @BuiltValueField(wireName: r'method')
  String get method;

  /// The stored status; never asked of a provider
  @BuiltValueField(wireName: r'status')
  String get status;

  @BuiltValueField(wireName: r'receipt_number')
  String get receiptNumber;

  @BuiltValueField(wireName: r'initiated_at')
  DateTime get initiatedAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime get updatedAt;

  PaymentStatusView._();

  factory PaymentStatusView([void updates(PaymentStatusViewBuilder b)]) =
      _$PaymentStatusView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PaymentStatusViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PaymentStatusView> get serializer =>
      _$PaymentStatusViewSerializer();
}

class _$PaymentStatusViewSerializer
    implements PrimitiveSerializer<PaymentStatusView> {
  @override
  final Iterable<Type> types = const [PaymentStatusView, _$PaymentStatusView];

  @override
  final String wireName = r'PaymentStatusView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PaymentStatusView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'reference';
    yield serializers.serialize(
      object.reference,
      specifiedType: const FullType(String),
    );
    yield r'payment_id';
    yield serializers.serialize(
      object.paymentId,
      specifiedType: const FullType(String),
    );
    yield r'method';
    yield serializers.serialize(
      object.method,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(String),
    );
    yield r'receipt_number';
    yield serializers.serialize(
      object.receiptNumber,
      specifiedType: const FullType(String),
    );
    yield r'initiated_at';
    yield serializers.serialize(
      object.initiatedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'updated_at';
    yield serializers.serialize(
      object.updatedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PaymentStatusView object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required PaymentStatusViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'reference':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reference = valueDes;
          break;
        case r'payment_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.paymentId = valueDes;
          break;
        case r'method':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.method = valueDes;
          break;
        case r'status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.status = valueDes;
          break;
        case r'receipt_number':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.receiptNumber = valueDes;
          break;
        case r'initiated_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.initiatedAt = valueDes;
          break;
        case r'updated_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.updatedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PaymentStatusView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PaymentStatusViewBuilder();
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
