//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_model_currency_line_dto.g.dart';

/// InstitutionModelCurrencyLineDto
///
/// Properties:
/// * [currency] - ISO 4217; null when the invoice holds none. Never merged.
/// * [status]
/// * [invoiceCount]
/// * [totalAmount] - Decimal string; summed only within this currency.
/// * [amountPaid] - Decimal string; summed only within this currency.
@BuiltValue()
abstract class InstitutionModelCurrencyLineDto
    implements
        Built<
          InstitutionModelCurrencyLineDto,
          InstitutionModelCurrencyLineDtoBuilder
        > {
  /// ISO 4217; null when the invoice holds none. Never merged.
  @BuiltValueField(wireName: r'currency')
  String? get currency;

  @BuiltValueField(wireName: r'status')
  String get status;

  @BuiltValueField(wireName: r'invoice_count')
  num get invoiceCount;

  /// Decimal string; summed only within this currency.
  @BuiltValueField(wireName: r'total_amount')
  String get totalAmount;

  /// Decimal string; summed only within this currency.
  @BuiltValueField(wireName: r'amount_paid')
  String get amountPaid;

  InstitutionModelCurrencyLineDto._();

  factory InstitutionModelCurrencyLineDto([
    void updates(InstitutionModelCurrencyLineDtoBuilder b),
  ]) = _$InstitutionModelCurrencyLineDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionModelCurrencyLineDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionModelCurrencyLineDto> get serializer =>
      _$InstitutionModelCurrencyLineDtoSerializer();
}

class _$InstitutionModelCurrencyLineDtoSerializer
    implements PrimitiveSerializer<InstitutionModelCurrencyLineDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionModelCurrencyLineDto,
    _$InstitutionModelCurrencyLineDto,
  ];

  @override
  final String wireName = r'InstitutionModelCurrencyLineDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionModelCurrencyLineDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'currency';
    yield object.currency == null
        ? null
        : serializers.serialize(
            object.currency,
            specifiedType: const FullType.nullable(String),
          );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(String),
    );
    yield r'invoice_count';
    yield serializers.serialize(
      object.invoiceCount,
      specifiedType: const FullType(num),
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
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionModelCurrencyLineDto object, {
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
    required InstitutionModelCurrencyLineDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.status = valueDes;
          break;
        case r'invoice_count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.invoiceCount = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionModelCurrencyLineDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionModelCurrencyLineDtoBuilder();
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
