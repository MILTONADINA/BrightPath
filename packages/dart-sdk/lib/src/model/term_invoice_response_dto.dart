//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'term_invoice_response_dto.g.dart';

/// TermInvoiceResponseDto
///
/// Properties:
/// * [id]
/// * [invoiceNumber]
/// * [totalAmount]
/// * [amountPaid]
/// * [currency]
/// * [status]
/// * [dueDate]
/// * [studentName]
/// * [admissionNumber]
@BuiltValue()
abstract class TermInvoiceResponseDto
    implements Built<TermInvoiceResponseDto, TermInvoiceResponseDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'invoice_number')
  String? get invoiceNumber;

  @BuiltValueField(wireName: r'total_amount')
  String get totalAmount;

  @BuiltValueField(wireName: r'amount_paid')
  String get amountPaid;

  @BuiltValueField(wireName: r'currency')
  String? get currency;

  @BuiltValueField(wireName: r'status')
  String? get status;

  @BuiltValueField(wireName: r'due_date')
  Date get dueDate;

  @BuiltValueField(wireName: r'student_name')
  String get studentName;

  @BuiltValueField(wireName: r'admission_number')
  String get admissionNumber;

  TermInvoiceResponseDto._();

  factory TermInvoiceResponseDto([
    void updates(TermInvoiceResponseDtoBuilder b),
  ]) = _$TermInvoiceResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TermInvoiceResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TermInvoiceResponseDto> get serializer =>
      _$TermInvoiceResponseDtoSerializer();
}

class _$TermInvoiceResponseDtoSerializer
    implements PrimitiveSerializer<TermInvoiceResponseDto> {
  @override
  final Iterable<Type> types = const [
    TermInvoiceResponseDto,
    _$TermInvoiceResponseDto,
  ];

  @override
  final String wireName = r'TermInvoiceResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TermInvoiceResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'invoice_number';
    yield object.invoiceNumber == null
        ? null
        : serializers.serialize(
            object.invoiceNumber,
            specifiedType: const FullType.nullable(String),
          );
    yield r'total_amount';
    yield serializers.serialize(
      object.totalAmount,
      specifiedType: const FullType(String),
    );
    yield r'amount_paid';
    yield serializers.serialize(
      object.amountPaid,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield object.currency == null
        ? null
        : serializers.serialize(
            object.currency,
            specifiedType: const FullType.nullable(String),
          );
    yield r'status';
    yield object.status == null
        ? null
        : serializers.serialize(
            object.status,
            specifiedType: const FullType.nullable(String),
          );
    yield r'due_date';
    yield serializers.serialize(
      object.dueDate,
      specifiedType: const FullType(Date),
    );
    yield r'student_name';
    yield serializers.serialize(
      object.studentName,
      specifiedType: const FullType(String),
    );
    yield r'admission_number';
    yield serializers.serialize(
      object.admissionNumber,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TermInvoiceResponseDto object, {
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
    required TermInvoiceResponseDtoBuilder result,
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
        case r'invoice_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.invoiceNumber = valueDes;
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
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.amountPaid = valueDes;
          break;
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.currency = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.status = valueDes;
          break;
        case r'due_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.dueDate = valueDes;
          break;
        case r'student_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentName = valueDes;
          break;
        case r'admission_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.admissionNumber = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TermInvoiceResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TermInvoiceResponseDtoBuilder();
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
