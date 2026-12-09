//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_update_invoice_dto.g.dart';

/// FinanceUpdateInvoiceDto
///
/// Properties:
/// * [status] - Operator-managed invoice status. Payment-derived and terminal states use dedicated payment/refund/cancel flows.
/// * [dueDate] - Due calendar day (YYYY-MM-DD)
/// * [notes] - Notes
@BuiltValue()
abstract class FinanceUpdateInvoiceDto
    implements Built<FinanceUpdateInvoiceDto, FinanceUpdateInvoiceDtoBuilder> {
  /// Operator-managed invoice status. Payment-derived and terminal states use dedicated payment/refund/cancel flows.
  @BuiltValueField(wireName: r'status')
  FinanceUpdateInvoiceDtoStatusEnum? get status;
  // enum statusEnum {  draft,  pending,  overdue,  };

  /// Due calendar day (YYYY-MM-DD)
  @BuiltValueField(wireName: r'due_date')
  String? get dueDate;

  /// Notes
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  FinanceUpdateInvoiceDto._();

  factory FinanceUpdateInvoiceDto([
    void updates(FinanceUpdateInvoiceDtoBuilder b),
  ]) = _$FinanceUpdateInvoiceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceUpdateInvoiceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceUpdateInvoiceDto> get serializer =>
      _$FinanceUpdateInvoiceDtoSerializer();
}

class _$FinanceUpdateInvoiceDtoSerializer
    implements PrimitiveSerializer<FinanceUpdateInvoiceDto> {
  @override
  final Iterable<Type> types = const [
    FinanceUpdateInvoiceDto,
    _$FinanceUpdateInvoiceDto,
  ];

  @override
  final String wireName = r'FinanceUpdateInvoiceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceUpdateInvoiceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.status != null) {
      yield r'status';
      yield serializers.serialize(
        object.status,
        specifiedType: const FullType(FinanceUpdateInvoiceDtoStatusEnum),
      );
    }
    if (object.dueDate != null) {
      yield r'due_date';
      yield serializers.serialize(
        object.dueDate,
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
    FinanceUpdateInvoiceDto object, {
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
    required FinanceUpdateInvoiceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FinanceUpdateInvoiceDtoStatusEnum,
                    ),
                  )
                  as FinanceUpdateInvoiceDtoStatusEnum;
          result.status = valueDes;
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
  FinanceUpdateInvoiceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceUpdateInvoiceDtoBuilder();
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

class FinanceUpdateInvoiceDtoStatusEnum extends EnumClass {
  /// Operator-managed invoice status. Payment-derived and terminal states use dedicated payment/refund/cancel flows.
  @BuiltValueEnumConst(wireName: r'draft')
  static const FinanceUpdateInvoiceDtoStatusEnum draft =
      _$financeUpdateInvoiceDtoStatusEnum_draft;

  /// Operator-managed invoice status. Payment-derived and terminal states use dedicated payment/refund/cancel flows.
  @BuiltValueEnumConst(wireName: r'pending')
  static const FinanceUpdateInvoiceDtoStatusEnum pending =
      _$financeUpdateInvoiceDtoStatusEnum_pending;

  /// Operator-managed invoice status. Payment-derived and terminal states use dedicated payment/refund/cancel flows.
  @BuiltValueEnumConst(wireName: r'overdue')
  static const FinanceUpdateInvoiceDtoStatusEnum overdue =
      _$financeUpdateInvoiceDtoStatusEnum_overdue;

  static Serializer<FinanceUpdateInvoiceDtoStatusEnum> get serializer =>
      _$financeUpdateInvoiceDtoStatusEnumSerializer;

  const FinanceUpdateInvoiceDtoStatusEnum._(String name) : super(name);

  static BuiltSet<FinanceUpdateInvoiceDtoStatusEnum> get values =>
      _$financeUpdateInvoiceDtoStatusEnumValues;
  static FinanceUpdateInvoiceDtoStatusEnum valueOf(String name) =>
      _$financeUpdateInvoiceDtoStatusEnumValueOf(name);
}
