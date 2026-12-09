//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'platform_invoice_currency_total_response_dto.g.dart';

/// PlatformInvoiceCurrencyTotalResponseDto
///
/// Properties:
/// * [currency]
/// * [amount] - Exact currency-bucket total; never a JSON number
@BuiltValue()
abstract class PlatformInvoiceCurrencyTotalResponseDto
    implements
        Built<
          PlatformInvoiceCurrencyTotalResponseDto,
          PlatformInvoiceCurrencyTotalResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'currency')
  String? get currency;

  /// Exact currency-bucket total; never a JSON number
  @BuiltValueField(wireName: r'amount')
  String get amount;

  PlatformInvoiceCurrencyTotalResponseDto._();

  factory PlatformInvoiceCurrencyTotalResponseDto([
    void updates(PlatformInvoiceCurrencyTotalResponseDtoBuilder b),
  ]) = _$PlatformInvoiceCurrencyTotalResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlatformInvoiceCurrencyTotalResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlatformInvoiceCurrencyTotalResponseDto> get serializer =>
      _$PlatformInvoiceCurrencyTotalResponseDtoSerializer();
}

class _$PlatformInvoiceCurrencyTotalResponseDtoSerializer
    implements PrimitiveSerializer<PlatformInvoiceCurrencyTotalResponseDto> {
  @override
  final Iterable<Type> types = const [
    PlatformInvoiceCurrencyTotalResponseDto,
    _$PlatformInvoiceCurrencyTotalResponseDto,
  ];

  @override
  final String wireName = r'PlatformInvoiceCurrencyTotalResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlatformInvoiceCurrencyTotalResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'currency';
    yield object.currency == null
        ? null
        : serializers.serialize(
            object.currency,
            specifiedType: const FullType.nullable(String),
          );
    yield r'amount';
    yield serializers.serialize(
      object.amount,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PlatformInvoiceCurrencyTotalResponseDto object, {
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
    required PlatformInvoiceCurrencyTotalResponseDtoBuilder result,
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
        case r'amount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.amount = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PlatformInvoiceCurrencyTotalResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlatformInvoiceCurrencyTotalResponseDtoBuilder();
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
