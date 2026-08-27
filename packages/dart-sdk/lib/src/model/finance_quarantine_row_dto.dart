//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_quarantine_row_dto.g.dart';

/// FinanceQuarantineRowDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [studentId]
/// * [organizationId]
/// * [amount] - Untrusted stored ledger amount; may itself be quarantined
/// * [currency] - Untrusted stored unit; not authenticated provider truth
/// * [paymentMethod]
/// * [paymentReference]
/// * [status]
/// * [needsReview]
/// * [reviewReason]
/// * [originalInvoiceId]
/// * [quarantinedAt]
@BuiltValue()
abstract class FinanceQuarantineRowDto
    implements Built<FinanceQuarantineRowDto, FinanceQuarantineRowDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'student_id')
  JsonObject? get studentId;

  @BuiltValueField(wireName: r'organization_id')
  JsonObject? get organizationId;

  /// Untrusted stored ledger amount; may itself be quarantined
  @BuiltValueField(wireName: r'amount')
  String get amount;

  /// Untrusted stored unit; not authenticated provider truth
  @BuiltValueField(wireName: r'currency')
  JsonObject? get currency;

  @BuiltValueField(wireName: r'payment_method')
  String get paymentMethod;

  @BuiltValueField(wireName: r'payment_reference')
  JsonObject? get paymentReference;

  @BuiltValueField(wireName: r'status')
  FinanceQuarantineRowDtoStatusEnum get status;
  // enum statusEnum {  completed,  };

  @BuiltValueField(wireName: r'needs_review')
  bool get needsReview;

  @BuiltValueField(wireName: r'review_reason')
  String get reviewReason;

  @BuiltValueField(wireName: r'original_invoice_id')
  JsonObject? get originalInvoiceId;

  @BuiltValueField(wireName: r'quarantined_at')
  DateTime get quarantinedAt;

  FinanceQuarantineRowDto._();

  factory FinanceQuarantineRowDto([
    void updates(FinanceQuarantineRowDtoBuilder b),
  ]) = _$FinanceQuarantineRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceQuarantineRowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceQuarantineRowDto> get serializer =>
      _$FinanceQuarantineRowDtoSerializer();
}

class _$FinanceQuarantineRowDtoSerializer
    implements PrimitiveSerializer<FinanceQuarantineRowDto> {
  @override
  final Iterable<Type> types = const [
    FinanceQuarantineRowDto,
    _$FinanceQuarantineRowDto,
  ];

  @override
  final String wireName = r'FinanceQuarantineRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceQuarantineRowDto object, {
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
    yield r'student_id';
    yield object.studentId == null
        ? null
        : serializers.serialize(
            object.studentId,
            specifiedType: const FullType.nullable(JsonObject),
          );
    yield r'organization_id';
    yield object.organizationId == null
        ? null
        : serializers.serialize(
            object.organizationId,
            specifiedType: const FullType.nullable(JsonObject),
          );
    yield r'amount';
    yield serializers.serialize(
      object.amount,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield object.currency == null
        ? null
        : serializers.serialize(
            object.currency,
            specifiedType: const FullType.nullable(JsonObject),
          );
    yield r'payment_method';
    yield serializers.serialize(
      object.paymentMethod,
      specifiedType: const FullType(String),
    );
    yield r'payment_reference';
    yield object.paymentReference == null
        ? null
        : serializers.serialize(
            object.paymentReference,
            specifiedType: const FullType.nullable(JsonObject),
          );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(FinanceQuarantineRowDtoStatusEnum),
    );
    yield r'needs_review';
    yield serializers.serialize(
      object.needsReview,
      specifiedType: const FullType(bool),
    );
    yield r'review_reason';
    yield serializers.serialize(
      object.reviewReason,
      specifiedType: const FullType(String),
    );
    yield r'original_invoice_id';
    yield object.originalInvoiceId == null
        ? null
        : serializers.serialize(
            object.originalInvoiceId,
            specifiedType: const FullType.nullable(JsonObject),
          );
    yield r'quarantined_at';
    yield serializers.serialize(
      object.quarantinedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceQuarantineRowDto object, {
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
    required FinanceQuarantineRowDtoBuilder result,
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
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(JsonObject),
                  )
                  as JsonObject?;
          if (valueDes == null) continue;
          result.studentId = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(JsonObject),
                  )
                  as JsonObject?;
          if (valueDes == null) continue;
          result.organizationId = valueDes;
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
                    specifiedType: const FullType.nullable(JsonObject),
                  )
                  as JsonObject?;
          if (valueDes == null) continue;
          result.currency = valueDes;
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
                    specifiedType: const FullType.nullable(JsonObject),
                  )
                  as JsonObject?;
          if (valueDes == null) continue;
          result.paymentReference = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FinanceQuarantineRowDtoStatusEnum,
                    ),
                  )
                  as FinanceQuarantineRowDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'needs_review':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.needsReview = valueDes;
          break;
        case r'review_reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reviewReason = valueDes;
          break;
        case r'original_invoice_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(JsonObject),
                  )
                  as JsonObject?;
          if (valueDes == null) continue;
          result.originalInvoiceId = valueDes;
          break;
        case r'quarantined_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.quarantinedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceQuarantineRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceQuarantineRowDtoBuilder();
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

class FinanceQuarantineRowDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'completed')
  static const FinanceQuarantineRowDtoStatusEnum completed =
      _$financeQuarantineRowDtoStatusEnum_completed;

  static Serializer<FinanceQuarantineRowDtoStatusEnum> get serializer =>
      _$financeQuarantineRowDtoStatusEnumSerializer;

  const FinanceQuarantineRowDtoStatusEnum._(String name) : super(name);

  static BuiltSet<FinanceQuarantineRowDtoStatusEnum> get values =>
      _$financeQuarantineRowDtoStatusEnumValues;
  static FinanceQuarantineRowDtoStatusEnum valueOf(String name) =>
      _$financeQuarantineRowDtoStatusEnumValueOf(name);
}
