//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundary_writeoff_prepare_dto.g.dart';

/// RecordBoundaryWriteoffPrepareDto
///
/// Properties:
/// * [intentId] - Client intent; a replay returns the same preparation
/// * [invoiceId] - The obligation (invoice) to write down
/// * [amount] - Exact amount in the invoice currency
/// * [currency] - Must equal the invoice currency; never converted
/// * [expectedAmountPaid] - amount_paid of the invoice as the preparer saw it
/// * [reason]
@BuiltValue()
abstract class RecordBoundaryWriteoffPrepareDto
    implements
        Built<
          RecordBoundaryWriteoffPrepareDto,
          RecordBoundaryWriteoffPrepareDtoBuilder
        > {
  /// Client intent; a replay returns the same preparation
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The obligation (invoice) to write down
  @BuiltValueField(wireName: r'invoice_id')
  String get invoiceId;

  /// Exact amount in the invoice currency
  @BuiltValueField(wireName: r'amount')
  String get amount;

  /// Must equal the invoice currency; never converted
  @BuiltValueField(wireName: r'currency')
  String get currency;

  /// amount_paid of the invoice as the preparer saw it
  @BuiltValueField(wireName: r'expected_amount_paid')
  String get expectedAmountPaid;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  RecordBoundaryWriteoffPrepareDto._();

  factory RecordBoundaryWriteoffPrepareDto([
    void updates(RecordBoundaryWriteoffPrepareDtoBuilder b),
  ]) = _$RecordBoundaryWriteoffPrepareDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordBoundaryWriteoffPrepareDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundaryWriteoffPrepareDto> get serializer =>
      _$RecordBoundaryWriteoffPrepareDtoSerializer();
}

class _$RecordBoundaryWriteoffPrepareDtoSerializer
    implements PrimitiveSerializer<RecordBoundaryWriteoffPrepareDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundaryWriteoffPrepareDto,
    _$RecordBoundaryWriteoffPrepareDto,
  ];

  @override
  final String wireName = r'RecordBoundaryWriteoffPrepareDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundaryWriteoffPrepareDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'invoice_id';
    yield serializers.serialize(
      object.invoiceId,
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
    yield r'expected_amount_paid';
    yield serializers.serialize(
      object.expectedAmountPaid,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordBoundaryWriteoffPrepareDto object, {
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
    required RecordBoundaryWriteoffPrepareDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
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
        case r'expected_amount_paid':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.expectedAmountPaid = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordBoundaryWriteoffPrepareDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundaryWriteoffPrepareDtoBuilder();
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
