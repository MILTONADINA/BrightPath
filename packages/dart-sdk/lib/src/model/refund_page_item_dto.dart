//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/finance_student_summary_dto.dart';
import 'package:brightpath_api/src/model/refund_payment_summary_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'refund_page_item_dto.g.dart';

/// RefundPageItemDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [paymentId]
/// * [studentId]
/// * [amount]
/// * [currency]
/// * [reason]
/// * [refundMethod]
/// * [status]
/// * [requestedBy]
/// * [approvedBy]
/// * [processedDate]
/// * [createdAt]
/// * [updatedAt]
/// * [deletedAt]
/// * [payments]
/// * [students]
@BuiltValue()
abstract class RefundPageItemDto
    implements Built<RefundPageItemDto, RefundPageItemDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'payment_id')
  String get paymentId;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'amount')
  String get amount;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'reason')
  String? get reason;

  @BuiltValueField(wireName: r'refund_method')
  String? get refundMethod;

  @BuiltValueField(wireName: r'status')
  RefundPageItemDtoStatusEnum get status;
  // enum statusEnum {  pending,  approved,  processed,  rejected,  };

  @BuiltValueField(wireName: r'requested_by')
  String? get requestedBy;

  @BuiltValueField(wireName: r'approved_by')
  String? get approvedBy;

  @BuiltValueField(wireName: r'processed_date')
  DateTime? get processedDate;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime get updatedAt;

  @BuiltValueField(wireName: r'deleted_at')
  DateTime? get deletedAt;

  @BuiltValueField(wireName: r'payments')
  RefundPaymentSummaryDto get payments;

  @BuiltValueField(wireName: r'students')
  FinanceStudentSummaryDto get students;

  RefundPageItemDto._();

  factory RefundPageItemDto([void updates(RefundPageItemDtoBuilder b)]) =
      _$RefundPageItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RefundPageItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RefundPageItemDto> get serializer =>
      _$RefundPageItemDtoSerializer();
}

class _$RefundPageItemDtoSerializer
    implements PrimitiveSerializer<RefundPageItemDto> {
  @override
  final Iterable<Type> types = const [RefundPageItemDto, _$RefundPageItemDto];

  @override
  final String wireName = r'RefundPageItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RefundPageItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'payment_id';
    yield serializers.serialize(
      object.paymentId,
      specifiedType: const FullType(String),
    );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'amount';
    yield serializers.serialize(
      object.amount,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield object.reason == null
        ? null
        : serializers.serialize(
            object.reason,
            specifiedType: const FullType.nullable(String),
          );
    yield r'refund_method';
    yield object.refundMethod == null
        ? null
        : serializers.serialize(
            object.refundMethod,
            specifiedType: const FullType.nullable(String),
          );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(RefundPageItemDtoStatusEnum),
    );
    yield r'requested_by';
    yield object.requestedBy == null
        ? null
        : serializers.serialize(
            object.requestedBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'approved_by';
    yield object.approvedBy == null
        ? null
        : serializers.serialize(
            object.approvedBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'processed_date';
    yield object.processedDate == null
        ? null
        : serializers.serialize(
            object.processedDate,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'updated_at';
    yield serializers.serialize(
      object.updatedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'deleted_at';
    yield object.deletedAt == null
        ? null
        : serializers.serialize(
            object.deletedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'payments';
    yield serializers.serialize(
      object.payments,
      specifiedType: const FullType(RefundPaymentSummaryDto),
    );
    yield r'students';
    yield serializers.serialize(
      object.students,
      specifiedType: const FullType(FinanceStudentSummaryDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RefundPageItemDto object, {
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
    required RefundPageItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'payment_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.paymentId = valueDes;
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
        case r'amount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.amount = valueDes;
          break;
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currency = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.reason = valueDes;
          break;
        case r'refund_method':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.refundMethod = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(RefundPageItemDtoStatusEnum),
                  )
                  as RefundPageItemDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'requested_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.requestedBy = valueDes;
          break;
        case r'approved_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.approvedBy = valueDes;
          break;
        case r'processed_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.processedDate = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        case r'updated_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.updatedAt = valueDes;
          break;
        case r'deleted_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.deletedAt = valueDes;
          break;
        case r'payments':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(RefundPaymentSummaryDto),
                  )
                  as RefundPaymentSummaryDto;
          result.payments.replace(valueDes);
          break;
        case r'students':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(FinanceStudentSummaryDto),
                  )
                  as FinanceStudentSummaryDto;
          result.students.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RefundPageItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RefundPageItemDtoBuilder();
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

class RefundPageItemDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'pending')
  static const RefundPageItemDtoStatusEnum pending =
      _$refundPageItemDtoStatusEnum_pending;
  @BuiltValueEnumConst(wireName: r'approved')
  static const RefundPageItemDtoStatusEnum approved =
      _$refundPageItemDtoStatusEnum_approved;
  @BuiltValueEnumConst(wireName: r'processed')
  static const RefundPageItemDtoStatusEnum processed =
      _$refundPageItemDtoStatusEnum_processed;
  @BuiltValueEnumConst(wireName: r'rejected')
  static const RefundPageItemDtoStatusEnum rejected =
      _$refundPageItemDtoStatusEnum_rejected;

  static Serializer<RefundPageItemDtoStatusEnum> get serializer =>
      _$refundPageItemDtoStatusEnumSerializer;

  const RefundPageItemDtoStatusEnum._(String name) : super(name);

  static BuiltSet<RefundPageItemDtoStatusEnum> get values =>
      _$refundPageItemDtoStatusEnumValues;
  static RefundPageItemDtoStatusEnum valueOf(String name) =>
      _$refundPageItemDtoStatusEnumValueOf(name);
}
