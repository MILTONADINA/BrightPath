//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_payment_dto.g.dart';

/// RecordPaymentDto
///
/// Properties:
/// * [invoiceId] - Tenant-scoped invoice UUID; supplies the canonical student
/// * [amount]
/// * [paymentMethod]
/// * [studentId] - Required by the service only when invoice_id is omitted
/// * [paymentDate] - Payment date; defaults to the tenant-local current date
/// * [transactionReference] - External transaction idempotency reference
/// * [notes]
@BuiltValue()
abstract class RecordPaymentDto
    implements Built<RecordPaymentDto, RecordPaymentDtoBuilder> {
  /// Tenant-scoped invoice UUID; supplies the canonical student
  @BuiltValueField(wireName: r'invoice_id')
  String? get invoiceId;

  @BuiltValueField(wireName: r'amount')
  String get amount;

  @BuiltValueField(wireName: r'payment_method')
  String get paymentMethod;

  /// Required by the service only when invoice_id is omitted
  @BuiltValueField(wireName: r'student_id')
  String? get studentId;

  /// Payment date; defaults to the tenant-local current date
  @BuiltValueField(wireName: r'payment_date')
  String? get paymentDate;

  /// External transaction idempotency reference
  @BuiltValueField(wireName: r'transaction_reference')
  String? get transactionReference;

  @BuiltValueField(wireName: r'notes')
  String? get notes;

  RecordPaymentDto._();

  factory RecordPaymentDto([void updates(RecordPaymentDtoBuilder b)]) =
      _$RecordPaymentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordPaymentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordPaymentDto> get serializer =>
      _$RecordPaymentDtoSerializer();
}

class _$RecordPaymentDtoSerializer
    implements PrimitiveSerializer<RecordPaymentDto> {
  @override
  final Iterable<Type> types = const [RecordPaymentDto, _$RecordPaymentDto];

  @override
  final String wireName = r'RecordPaymentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordPaymentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.invoiceId != null) {
      yield r'invoice_id';
      yield serializers.serialize(
        object.invoiceId,
        specifiedType: const FullType(String),
      );
    }
    yield r'amount';
    yield serializers.serialize(
      object.amount,
      specifiedType: const FullType(String),
    );
    yield r'payment_method';
    yield serializers.serialize(
      object.paymentMethod,
      specifiedType: const FullType(String),
    );
    if (object.studentId != null) {
      yield r'student_id';
      yield serializers.serialize(
        object.studentId,
        specifiedType: const FullType(String),
      );
    }
    if (object.paymentDate != null) {
      yield r'payment_date';
      yield serializers.serialize(
        object.paymentDate,
        specifiedType: const FullType(String),
      );
    }
    if (object.transactionReference != null) {
      yield r'transaction_reference';
      yield serializers.serialize(
        object.transactionReference,
        specifiedType: const FullType(String),
      );
    }
    if (object.notes != null) {
      yield r'notes';
      yield serializers.serialize(
        object.notes,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordPaymentDto object, {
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
    required RecordPaymentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'invoice_id':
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
        case r'payment_method':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.paymentMethod = valueDes;
          break;
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'payment_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.paymentDate = valueDes;
          break;
        case r'transaction_reference':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.transactionReference = valueDes;
          break;
        case r'notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.notes = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordPaymentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordPaymentDtoBuilder();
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
