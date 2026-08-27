//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/statement_term_response_dto.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'student_statement_invoice_response_dto.g.dart';

/// StudentStatementInvoiceResponseDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [studentId]
/// * [invoiceNumber]
/// * [termId]
/// * [totalAmount]
/// * [amountPaid]
/// * [currency]
/// * [status]
/// * [dueDate]
/// * [terms]
@BuiltValue()
abstract class StudentStatementInvoiceResponseDto
    implements
        Built<
          StudentStatementInvoiceResponseDto,
          StudentStatementInvoiceResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'invoice_number')
  String get invoiceNumber;

  @BuiltValueField(wireName: r'term_id')
  JsonObject? get termId;

  @BuiltValueField(wireName: r'total_amount')
  String get totalAmount;

  @BuiltValueField(wireName: r'amount_paid')
  String? get amountPaid;

  @BuiltValueField(wireName: r'currency')
  JsonObject? get currency;

  @BuiltValueField(wireName: r'status')
  StudentStatementInvoiceResponseDtoStatusEnum get status;
  // enum statusEnum {  draft,  pending,  partial,  paid,  overdue,  cancelled,  refunded,  };

  @BuiltValueField(wireName: r'due_date')
  DateTime get dueDate;

  @BuiltValueField(wireName: r'terms')
  StatementTermResponseDto? get terms;

  StudentStatementInvoiceResponseDto._();

  factory StudentStatementInvoiceResponseDto([
    void updates(StudentStatementInvoiceResponseDtoBuilder b),
  ]) = _$StudentStatementInvoiceResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StudentStatementInvoiceResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StudentStatementInvoiceResponseDto> get serializer =>
      _$StudentStatementInvoiceResponseDtoSerializer();
}

class _$StudentStatementInvoiceResponseDtoSerializer
    implements PrimitiveSerializer<StudentStatementInvoiceResponseDto> {
  @override
  final Iterable<Type> types = const [
    StudentStatementInvoiceResponseDto,
    _$StudentStatementInvoiceResponseDto,
  ];

  @override
  final String wireName = r'StudentStatementInvoiceResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StudentStatementInvoiceResponseDto object, {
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
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'invoice_number';
    yield serializers.serialize(
      object.invoiceNumber,
      specifiedType: const FullType(String),
    );
    yield r'term_id';
    yield object.termId == null
        ? null
        : serializers.serialize(
            object.termId,
            specifiedType: const FullType.nullable(JsonObject),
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
    yield r'currency';
    yield object.currency == null
        ? null
        : serializers.serialize(
            object.currency,
            specifiedType: const FullType.nullable(JsonObject),
          );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(
        StudentStatementInvoiceResponseDtoStatusEnum,
      ),
    );
    yield r'due_date';
    yield serializers.serialize(
      object.dueDate,
      specifiedType: const FullType(DateTime),
    );
    yield r'terms';
    yield object.terms == null
        ? null
        : serializers.serialize(
            object.terms,
            specifiedType: const FullType.nullable(StatementTermResponseDto),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    StudentStatementInvoiceResponseDto object, {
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
    required StudentStatementInvoiceResponseDtoBuilder result,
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
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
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
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      StudentStatementInvoiceResponseDtoStatusEnum,
                    ),
                  )
                  as StudentStatementInvoiceResponseDtoStatusEnum;
          result.status = valueDes;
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
        case r'terms':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      StatementTermResponseDto,
                    ),
                  )
                  as StatementTermResponseDto?;
          if (valueDes == null) continue;
          result.terms.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StudentStatementInvoiceResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StudentStatementInvoiceResponseDtoBuilder();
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

class StudentStatementInvoiceResponseDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'draft')
  static const StudentStatementInvoiceResponseDtoStatusEnum draft =
      _$studentStatementInvoiceResponseDtoStatusEnum_draft;
  @BuiltValueEnumConst(wireName: r'pending')
  static const StudentStatementInvoiceResponseDtoStatusEnum pending =
      _$studentStatementInvoiceResponseDtoStatusEnum_pending;
  @BuiltValueEnumConst(wireName: r'partial')
  static const StudentStatementInvoiceResponseDtoStatusEnum partial =
      _$studentStatementInvoiceResponseDtoStatusEnum_partial;
  @BuiltValueEnumConst(wireName: r'paid')
  static const StudentStatementInvoiceResponseDtoStatusEnum paid =
      _$studentStatementInvoiceResponseDtoStatusEnum_paid;
  @BuiltValueEnumConst(wireName: r'overdue')
  static const StudentStatementInvoiceResponseDtoStatusEnum overdue =
      _$studentStatementInvoiceResponseDtoStatusEnum_overdue;
  @BuiltValueEnumConst(wireName: r'cancelled')
  static const StudentStatementInvoiceResponseDtoStatusEnum cancelled =
      _$studentStatementInvoiceResponseDtoStatusEnum_cancelled;
  @BuiltValueEnumConst(wireName: r'refunded')
  static const StudentStatementInvoiceResponseDtoStatusEnum refunded =
      _$studentStatementInvoiceResponseDtoStatusEnum_refunded;

  static Serializer<StudentStatementInvoiceResponseDtoStatusEnum>
  get serializer => _$studentStatementInvoiceResponseDtoStatusEnumSerializer;

  const StudentStatementInvoiceResponseDtoStatusEnum._(String name)
    : super(name);

  static BuiltSet<StudentStatementInvoiceResponseDtoStatusEnum> get values =>
      _$studentStatementInvoiceResponseDtoStatusEnumValues;
  static StudentStatementInvoiceResponseDtoStatusEnum valueOf(String name) =>
      _$studentStatementInvoiceResponseDtoStatusEnumValueOf(name);
}
