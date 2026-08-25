//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/invoice_item_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_invoice_with_items_dto.g.dart';

/// CreateInvoiceWithItemsDto
///
/// Properties:
/// * [invoiceNumber] - Unique invoice number
/// * [studentId] - Student UUID
/// * [academicYearId] - Academic year UUID
/// * [termId] - Term UUID
/// * [issueDate] - Invoice issue date
/// * [dueDate] - Invoice due date
/// * [subtotal] - Subtotal before discounts
/// * [discountAmount] - Exact decimal discount amount
/// * [totalAmount] - Total amount after discounts
/// * [status] - Operator-managed invoice status
/// * [notes] - Additional notes
/// * [clientRequestId] - Client-minted idempotency key (UUID). Sent once per logical create; a retry/replay with the same value returns the existing invoice instead of billing the student twice.
/// * [items] - Invoice line items
@BuiltValue()
abstract class CreateInvoiceWithItemsDto
    implements
        Built<CreateInvoiceWithItemsDto, CreateInvoiceWithItemsDtoBuilder> {
  /// Unique invoice number
  @BuiltValueField(wireName: r'invoice_number')
  String get invoiceNumber;

  /// Student UUID
  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  /// Academic year UUID
  @BuiltValueField(wireName: r'academic_year_id')
  String get academicYearId;

  /// Term UUID
  @BuiltValueField(wireName: r'term_id')
  String? get termId;

  /// Invoice issue date
  @BuiltValueField(wireName: r'issue_date')
  String get issueDate;

  /// Invoice due date
  @BuiltValueField(wireName: r'due_date')
  String get dueDate;

  /// Subtotal before discounts
  @BuiltValueField(wireName: r'subtotal')
  String? get subtotal;

  /// Exact decimal discount amount
  @BuiltValueField(wireName: r'discount_amount')
  String? get discountAmount;

  /// Total amount after discounts
  @BuiltValueField(wireName: r'total_amount')
  String? get totalAmount;

  /// Operator-managed invoice status
  @BuiltValueField(wireName: r'status')
  CreateInvoiceWithItemsDtoStatusEnum? get status;
  // enum statusEnum {  draft,  pending,  overdue,  };

  /// Additional notes
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  /// Client-minted idempotency key (UUID). Sent once per logical create; a retry/replay with the same value returns the existing invoice instead of billing the student twice.
  @BuiltValueField(wireName: r'client_request_id')
  String? get clientRequestId;

  /// Invoice line items
  @BuiltValueField(wireName: r'items')
  BuiltList<InvoiceItemDto>? get items;

  CreateInvoiceWithItemsDto._();

  factory CreateInvoiceWithItemsDto([
    void updates(CreateInvoiceWithItemsDtoBuilder b),
  ]) = _$CreateInvoiceWithItemsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateInvoiceWithItemsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateInvoiceWithItemsDto> get serializer =>
      _$CreateInvoiceWithItemsDtoSerializer();
}

class _$CreateInvoiceWithItemsDtoSerializer
    implements PrimitiveSerializer<CreateInvoiceWithItemsDto> {
  @override
  final Iterable<Type> types = const [
    CreateInvoiceWithItemsDto,
    _$CreateInvoiceWithItemsDto,
  ];

  @override
  final String wireName = r'CreateInvoiceWithItemsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateInvoiceWithItemsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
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
    if (object.termId != null) {
      yield r'term_id';
      yield serializers.serialize(
        object.termId,
        specifiedType: const FullType(String),
      );
    }
    yield r'issue_date';
    yield serializers.serialize(
      object.issueDate,
      specifiedType: const FullType(String),
    );
    yield r'due_date';
    yield serializers.serialize(
      object.dueDate,
      specifiedType: const FullType(String),
    );
    if (object.subtotal != null) {
      yield r'subtotal';
      yield serializers.serialize(
        object.subtotal,
        specifiedType: const FullType(String),
      );
    }
    if (object.discountAmount != null) {
      yield r'discount_amount';
      yield serializers.serialize(
        object.discountAmount,
        specifiedType: const FullType(String),
      );
    }
    if (object.totalAmount != null) {
      yield r'total_amount';
      yield serializers.serialize(
        object.totalAmount,
        specifiedType: const FullType(String),
      );
    }
    if (object.status != null) {
      yield r'status';
      yield serializers.serialize(
        object.status,
        specifiedType: const FullType(CreateInvoiceWithItemsDtoStatusEnum),
      );
    }
    if (object.notes != null) {
      yield r'notes';
      yield serializers.serialize(
        object.notes,
        specifiedType: const FullType(String),
      );
    }
    if (object.clientRequestId != null) {
      yield r'client_request_id';
      yield serializers.serialize(
        object.clientRequestId,
        specifiedType: const FullType(String),
      );
    }
    if (object.items != null) {
      yield r'items';
      yield serializers.serialize(
        object.items,
        specifiedType: const FullType(BuiltList, [FullType(InvoiceItemDto)]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateInvoiceWithItemsDto object, {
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
    required CreateInvoiceWithItemsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.termId = valueDes;
          break;
        case r'issue_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.issueDate = valueDes;
          break;
        case r'due_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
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
                    specifiedType: const FullType(String),
                  )
                  as String;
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
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateInvoiceWithItemsDtoStatusEnum,
                    ),
                  )
                  as CreateInvoiceWithItemsDtoStatusEnum;
          result.status = valueDes;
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
        case r'client_request_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.clientRequestId = valueDes;
          break;
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(InvoiceItemDto),
                    ]),
                  )
                  as BuiltList<InvoiceItemDto>;
          result.items.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateInvoiceWithItemsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateInvoiceWithItemsDtoBuilder();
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

class CreateInvoiceWithItemsDtoStatusEnum extends EnumClass {
  /// Operator-managed invoice status
  @BuiltValueEnumConst(wireName: r'draft')
  static const CreateInvoiceWithItemsDtoStatusEnum draft =
      _$createInvoiceWithItemsDtoStatusEnum_draft;

  /// Operator-managed invoice status
  @BuiltValueEnumConst(wireName: r'pending')
  static const CreateInvoiceWithItemsDtoStatusEnum pending =
      _$createInvoiceWithItemsDtoStatusEnum_pending;

  /// Operator-managed invoice status
  @BuiltValueEnumConst(wireName: r'overdue')
  static const CreateInvoiceWithItemsDtoStatusEnum overdue =
      _$createInvoiceWithItemsDtoStatusEnum_overdue;

  static Serializer<CreateInvoiceWithItemsDtoStatusEnum> get serializer =>
      _$createInvoiceWithItemsDtoStatusEnumSerializer;

  const CreateInvoiceWithItemsDtoStatusEnum._(String name) : super(name);

  static BuiltSet<CreateInvoiceWithItemsDtoStatusEnum> get values =>
      _$createInvoiceWithItemsDtoStatusEnumValues;
  static CreateInvoiceWithItemsDtoStatusEnum valueOf(String name) =>
      _$createInvoiceWithItemsDtoStatusEnumValueOf(name);
}
