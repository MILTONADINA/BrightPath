//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'request_invoice_correction_dto.g.dart';

/// RequestInvoiceCorrectionDto
///
/// Properties:
/// * [amount] - Amount by which the invoice owed is reduced, exact decimal string with two places. Refused above the balance the preparer saw.
/// * [currency] - ISO 4217 currency of the correction; must equal the invoice currency.
/// * [baseBalance] - The balance the preparer read. The correction is refused if the invoice balance has moved since (stale base).
/// * [reason] - Why the correction is needed. Required and kept with the record.
@BuiltValue()
abstract class RequestInvoiceCorrectionDto
    implements
        Built<RequestInvoiceCorrectionDto, RequestInvoiceCorrectionDtoBuilder> {
  /// Amount by which the invoice owed is reduced, exact decimal string with two places. Refused above the balance the preparer saw.
  @BuiltValueField(wireName: r'amount')
  String get amount;

  /// ISO 4217 currency of the correction; must equal the invoice currency.
  @BuiltValueField(wireName: r'currency')
  String get currency;

  /// The balance the preparer read. The correction is refused if the invoice balance has moved since (stale base).
  @BuiltValueField(wireName: r'base_balance')
  String get baseBalance;

  /// Why the correction is needed. Required and kept with the record.
  @BuiltValueField(wireName: r'reason')
  String get reason;

  RequestInvoiceCorrectionDto._();

  factory RequestInvoiceCorrectionDto([
    void updates(RequestInvoiceCorrectionDtoBuilder b),
  ]) = _$RequestInvoiceCorrectionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RequestInvoiceCorrectionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RequestInvoiceCorrectionDto> get serializer =>
      _$RequestInvoiceCorrectionDtoSerializer();
}

class _$RequestInvoiceCorrectionDtoSerializer
    implements PrimitiveSerializer<RequestInvoiceCorrectionDto> {
  @override
  final Iterable<Type> types = const [
    RequestInvoiceCorrectionDto,
    _$RequestInvoiceCorrectionDto,
  ];

  @override
  final String wireName = r'RequestInvoiceCorrectionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RequestInvoiceCorrectionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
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
    yield r'base_balance';
    yield serializers.serialize(
      object.baseBalance,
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
    RequestInvoiceCorrectionDto object, {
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
    required RequestInvoiceCorrectionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'amount':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.amount = valueDes;
          break;
        case r'currency':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.currency = valueDes;
          break;
        case r'base_balance':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.baseBalance = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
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
  RequestInvoiceCorrectionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RequestInvoiceCorrectionDtoBuilder();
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
