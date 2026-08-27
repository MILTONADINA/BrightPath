//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/invoice_list_item_response_dto.dart';
import 'package:brightpath_api/src/model/invoice_list_student_response_dto.dart';
import 'package:brightpath_api/src/model/invoice_list_named_relation_dto.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'invoice_list_page_item_dto.g.dart';

/// InvoiceListPageItemDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [invoiceNumber]
/// * [studentId]
/// * [academicYearId]
/// * [termId]
/// * [issueDate]
/// * [dueDate]
/// * [subtotal]
/// * [discountAmount]
/// * [totalAmount]
/// * [amountPaid]
/// * [balance]
/// * [status]
/// * [notes]
/// * [createdBy]
/// * [createdAt]
/// * [updatedAt]
/// * [organizationId]
/// * [issuedDate]
/// * [currency]
/// * [deletedAt]
/// * [students]
/// * [terms]
/// * [academicYears]
/// * [invoiceItems]
@BuiltValue()
abstract class InvoiceListPageItemDto
    implements Built<InvoiceListPageItemDto, InvoiceListPageItemDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'invoice_number')
  String get invoiceNumber;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'academic_year_id')
  String get academicYearId;

  @BuiltValueField(wireName: r'term_id')
  JsonObject? get termId;

  @BuiltValueField(wireName: r'issue_date')
  DateTime get issueDate;

  @BuiltValueField(wireName: r'due_date')
  DateTime get dueDate;

  @BuiltValueField(wireName: r'subtotal')
  String get subtotal;

  @BuiltValueField(wireName: r'discount_amount')
  String? get discountAmount;

  @BuiltValueField(wireName: r'total_amount')
  String get totalAmount;

  @BuiltValueField(wireName: r'amount_paid')
  String? get amountPaid;

  @BuiltValueField(wireName: r'balance')
  String? get balance;

  @BuiltValueField(wireName: r'status')
  InvoiceListPageItemDtoStatusEnum get status;
  // enum statusEnum {  draft,  pending,  partial,  paid,  overdue,  cancelled,  refunded,  };

  @BuiltValueField(wireName: r'notes')
  JsonObject? get notes;

  @BuiltValueField(wireName: r'created_by')
  String get createdBy;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime get updatedAt;

  @BuiltValueField(wireName: r'organization_id')
  JsonObject? get organizationId;

  @BuiltValueField(wireName: r'issued_date')
  DateTime? get issuedDate;

  @BuiltValueField(wireName: r'currency')
  JsonObject? get currency;

  @BuiltValueField(wireName: r'deleted_at')
  DateTime? get deletedAt;

  @BuiltValueField(wireName: r'students')
  InvoiceListStudentResponseDto get students;

  @BuiltValueField(wireName: r'terms')
  InvoiceListNamedRelationDto? get terms;

  @BuiltValueField(wireName: r'academic_years')
  InvoiceListNamedRelationDto get academicYears;

  @BuiltValueField(wireName: r'invoiceItems')
  BuiltList<InvoiceListItemResponseDto> get invoiceItems;

  InvoiceListPageItemDto._();

  factory InvoiceListPageItemDto([
    void updates(InvoiceListPageItemDtoBuilder b),
  ]) = _$InvoiceListPageItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InvoiceListPageItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InvoiceListPageItemDto> get serializer =>
      _$InvoiceListPageItemDtoSerializer();
}

class _$InvoiceListPageItemDtoSerializer
    implements PrimitiveSerializer<InvoiceListPageItemDto> {
  @override
  final Iterable<Type> types = const [
    InvoiceListPageItemDto,
    _$InvoiceListPageItemDto,
  ];

  @override
  final String wireName = r'InvoiceListPageItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InvoiceListPageItemDto object, {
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
    yield r'invoice_number';
    yield serializers.serialize(
      object.invoiceNumber,
      specifiedType: const FullType(String),
    );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'academic_year_id';
    yield serializers.serialize(
      object.academicYearId,
      specifiedType: const FullType(String),
    );
    yield r'term_id';
    yield object.termId == null
        ? null
        : serializers.serialize(
            object.termId,
            specifiedType: const FullType.nullable(JsonObject),
          );
    yield r'issue_date';
    yield serializers.serialize(
      object.issueDate,
      specifiedType: const FullType(DateTime),
    );
    yield r'due_date';
    yield serializers.serialize(
      object.dueDate,
      specifiedType: const FullType(DateTime),
    );
    yield r'subtotal';
    yield serializers.serialize(
      object.subtotal,
      specifiedType: const FullType(String),
    );
    yield r'discount_amount';
    yield object.discountAmount == null
        ? null
        : serializers.serialize(
            object.discountAmount,
            specifiedType: const FullType.nullable(String),
          );
    yield r'total_amount';
    yield serializers.serialize(
      object.totalAmount,
      specifiedType: const FullType(String),
    );
    yield r'amount_paid';
    yield object.amountPaid == null
        ? null
        : serializers.serialize(
            object.amountPaid,
            specifiedType: const FullType.nullable(String),
          );
    yield r'balance';
    yield object.balance == null
        ? null
        : serializers.serialize(
            object.balance,
            specifiedType: const FullType.nullable(String),
          );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(InvoiceListPageItemDtoStatusEnum),
    );
    yield r'notes';
    yield object.notes == null
        ? null
        : serializers.serialize(
            object.notes,
            specifiedType: const FullType.nullable(JsonObject),
          );
    yield r'created_by';
    yield serializers.serialize(
      object.createdBy,
      specifiedType: const FullType(String),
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
    yield r'organization_id';
    yield object.organizationId == null
        ? null
        : serializers.serialize(
            object.organizationId,
            specifiedType: const FullType.nullable(JsonObject),
          );
    yield r'issued_date';
    yield object.issuedDate == null
        ? null
        : serializers.serialize(
            object.issuedDate,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'currency';
    yield object.currency == null
        ? null
        : serializers.serialize(
            object.currency,
            specifiedType: const FullType.nullable(JsonObject),
          );
    yield r'deleted_at';
    yield object.deletedAt == null
        ? null
        : serializers.serialize(
            object.deletedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'students';
    yield serializers.serialize(
      object.students,
      specifiedType: const FullType(InvoiceListStudentResponseDto),
    );
    yield r'terms';
    yield object.terms == null
        ? null
        : serializers.serialize(
            object.terms,
            specifiedType: const FullType.nullable(InvoiceListNamedRelationDto),
          );
    yield r'academic_years';
    yield serializers.serialize(
      object.academicYears,
      specifiedType: const FullType(InvoiceListNamedRelationDto),
    );
    yield r'invoiceItems';
    yield serializers.serialize(
      object.invoiceItems,
      specifiedType: const FullType(BuiltList, [
        FullType(InvoiceListItemResponseDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    InvoiceListPageItemDto object, {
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
    required InvoiceListPageItemDtoBuilder result,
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
        case r'invoice_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.invoiceNumber = valueDes;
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
        case r'academic_year_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.academicYearId = valueDes;
          break;
        case r'term_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(JsonObject),
                  )
                  as JsonObject?;
          if (valueDes == null) continue;
          result.termId = valueDes;
          break;
        case r'issue_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.issueDate = valueDes;
          break;
        case r'due_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.dueDate = valueDes;
          break;
        case r'subtotal':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.subtotal = valueDes;
          break;
        case r'discount_amount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.discountAmount = valueDes;
          break;
        case r'total_amount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.totalAmount = valueDes;
          break;
        case r'amount_paid':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.amountPaid = valueDes;
          break;
        case r'balance':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.balance = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      InvoiceListPageItemDtoStatusEnum,
                    ),
                  )
                  as InvoiceListPageItemDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(JsonObject),
                  )
                  as JsonObject?;
          if (valueDes == null) continue;
          result.notes = valueDes;
          break;
        case r'created_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.createdBy = valueDes;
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
        case r'issued_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.issuedDate = valueDes;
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
        case r'students':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      InvoiceListStudentResponseDto,
                    ),
                  )
                  as InvoiceListStudentResponseDto;
          result.students.replace(valueDes);
          break;
        case r'terms':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      InvoiceListNamedRelationDto,
                    ),
                  )
                  as InvoiceListNamedRelationDto?;
          if (valueDes == null) continue;
          result.terms.replace(valueDes);
          break;
        case r'academic_years':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(InvoiceListNamedRelationDto),
                  )
                  as InvoiceListNamedRelationDto;
          result.academicYears.replace(valueDes);
          break;
        case r'invoiceItems':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(InvoiceListItemResponseDto),
                    ]),
                  )
                  as BuiltList<InvoiceListItemResponseDto>;
          result.invoiceItems.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InvoiceListPageItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InvoiceListPageItemDtoBuilder();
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

class InvoiceListPageItemDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'draft')
  static const InvoiceListPageItemDtoStatusEnum draft =
      _$invoiceListPageItemDtoStatusEnum_draft;
  @BuiltValueEnumConst(wireName: r'pending')
  static const InvoiceListPageItemDtoStatusEnum pending =
      _$invoiceListPageItemDtoStatusEnum_pending;
  @BuiltValueEnumConst(wireName: r'partial')
  static const InvoiceListPageItemDtoStatusEnum partial =
      _$invoiceListPageItemDtoStatusEnum_partial;
  @BuiltValueEnumConst(wireName: r'paid')
  static const InvoiceListPageItemDtoStatusEnum paid =
      _$invoiceListPageItemDtoStatusEnum_paid;
  @BuiltValueEnumConst(wireName: r'overdue')
  static const InvoiceListPageItemDtoStatusEnum overdue =
      _$invoiceListPageItemDtoStatusEnum_overdue;
  @BuiltValueEnumConst(wireName: r'cancelled')
  static const InvoiceListPageItemDtoStatusEnum cancelled =
      _$invoiceListPageItemDtoStatusEnum_cancelled;
  @BuiltValueEnumConst(wireName: r'refunded')
  static const InvoiceListPageItemDtoStatusEnum refunded =
      _$invoiceListPageItemDtoStatusEnum_refunded;

  static Serializer<InvoiceListPageItemDtoStatusEnum> get serializer =>
      _$invoiceListPageItemDtoStatusEnumSerializer;

  const InvoiceListPageItemDtoStatusEnum._(String name) : super(name);

  static BuiltSet<InvoiceListPageItemDtoStatusEnum> get values =>
      _$invoiceListPageItemDtoStatusEnumValues;
  static InvoiceListPageItemDtoStatusEnum valueOf(String name) =>
      _$invoiceListPageItemDtoStatusEnumValueOf(name);
}
