//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_payment_dto.g.dart';

/// UpdatePaymentDto
///
/// Properties:
/// * [amount] - Exact decimal payment amount
/// * [status] - Payment status
/// * [paymentMethod] - Payment method
/// * [paymentReference] - External payment reference
/// * [receiptNumber] - Receipt number
/// * [invoiceId] - Associated invoice UUID
/// * [paymentDate] - Payment date (ISO)
/// * [notes] - Free-text notes
/// * [metadata] - Opaque gateway/refund metadata stored on the payment
@BuiltValue()
abstract class UpdatePaymentDto
    implements Built<UpdatePaymentDto, UpdatePaymentDtoBuilder> {
  /// Exact decimal payment amount
  @BuiltValueField(wireName: r'amount')
  String? get amount;

  /// Payment status
  @BuiltValueField(wireName: r'status')
  UpdatePaymentDtoStatusEnum? get status;
  // enum statusEnum {  pending,  completed,  failed,  cancelled,  verified,  };

  /// Payment method
  @BuiltValueField(wireName: r'payment_method')
  String? get paymentMethod;

  /// External payment reference
  @BuiltValueField(wireName: r'payment_reference')
  String? get paymentReference;

  /// Receipt number
  @BuiltValueField(wireName: r'receipt_number')
  String? get receiptNumber;

  /// Associated invoice UUID
  @BuiltValueField(wireName: r'invoice_id')
  String? get invoiceId;

  /// Payment date (ISO)
  @BuiltValueField(wireName: r'payment_date')
  String? get paymentDate;

  /// Free-text notes
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  /// Opaque gateway/refund metadata stored on the payment
  @BuiltValueField(wireName: r'metadata')
  BuiltMap<String, JsonObject?>? get metadata;

  UpdatePaymentDto._();

  factory UpdatePaymentDto([void updates(UpdatePaymentDtoBuilder b)]) =
      _$UpdatePaymentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdatePaymentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdatePaymentDto> get serializer =>
      _$UpdatePaymentDtoSerializer();
}

class _$UpdatePaymentDtoSerializer
    implements PrimitiveSerializer<UpdatePaymentDto> {
  @override
  final Iterable<Type> types = const [UpdatePaymentDto, _$UpdatePaymentDto];

  @override
  final String wireName = r'UpdatePaymentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdatePaymentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.amount != null) {
      yield r'amount';
      yield serializers.serialize(
        object.amount,
        specifiedType: const FullType(String),
      );
    }
    if (object.status != null) {
      yield r'status';
      yield serializers.serialize(
        object.status,
        specifiedType: const FullType(UpdatePaymentDtoStatusEnum),
      );
    }
    if (object.paymentMethod != null) {
      yield r'payment_method';
      yield serializers.serialize(
        object.paymentMethod,
        specifiedType: const FullType(String),
      );
    }
    if (object.paymentReference != null) {
      yield r'payment_reference';
      yield serializers.serialize(
        object.paymentReference,
        specifiedType: const FullType(String),
      );
    }
    if (object.receiptNumber != null) {
      yield r'receipt_number';
      yield serializers.serialize(
        object.receiptNumber,
        specifiedType: const FullType(String),
      );
    }
    if (object.invoiceId != null) {
      yield r'invoice_id';
      yield serializers.serialize(
        object.invoiceId,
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
    if (object.notes != null) {
      yield r'notes';
      yield serializers.serialize(
        object.notes,
        specifiedType: const FullType(String),
      );
    }
    if (object.metadata != null) {
      yield r'metadata';
      yield serializers.serialize(
        object.metadata,
        specifiedType: const FullType(BuiltMap, [
          FullType(String),
          FullType.nullable(JsonObject),
        ]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdatePaymentDto object, {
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
    required UpdatePaymentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'amount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.amount = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(UpdatePaymentDtoStatusEnum),
                  )
                  as UpdatePaymentDtoStatusEnum;
          result.status = valueDes;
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
        case r'payment_reference':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.paymentReference = valueDes;
          break;
        case r'receipt_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.receiptNumber = valueDes;
          break;
        case r'invoice_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.invoiceId = valueDes;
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
        case r'notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.notes = valueDes;
          break;
        case r'metadata':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>;
          result.metadata.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdatePaymentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdatePaymentDtoBuilder();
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

class UpdatePaymentDtoStatusEnum extends EnumClass {
  /// Payment status
  @BuiltValueEnumConst(wireName: r'pending')
  static const UpdatePaymentDtoStatusEnum pending =
      _$updatePaymentDtoStatusEnum_pending;

  /// Payment status
  @BuiltValueEnumConst(wireName: r'completed')
  static const UpdatePaymentDtoStatusEnum completed =
      _$updatePaymentDtoStatusEnum_completed;

  /// Payment status
  @BuiltValueEnumConst(wireName: r'failed')
  static const UpdatePaymentDtoStatusEnum failed =
      _$updatePaymentDtoStatusEnum_failed;

  /// Payment status
  @BuiltValueEnumConst(wireName: r'cancelled')
  static const UpdatePaymentDtoStatusEnum cancelled =
      _$updatePaymentDtoStatusEnum_cancelled;

  /// Payment status
  @BuiltValueEnumConst(wireName: r'verified')
  static const UpdatePaymentDtoStatusEnum verified =
      _$updatePaymentDtoStatusEnum_verified;

  static Serializer<UpdatePaymentDtoStatusEnum> get serializer =>
      _$updatePaymentDtoStatusEnumSerializer;

  const UpdatePaymentDtoStatusEnum._(String name) : super(name);

  static BuiltSet<UpdatePaymentDtoStatusEnum> get values =>
      _$updatePaymentDtoStatusEnumValues;
  static UpdatePaymentDtoStatusEnum valueOf(String name) =>
      _$updatePaymentDtoStatusEnumValueOf(name);
}
