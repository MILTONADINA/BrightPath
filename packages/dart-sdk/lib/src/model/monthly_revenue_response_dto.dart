//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'monthly_revenue_response_dto.g.dart';

/// MonthlyRevenueResponseDto
///
/// Properties:
/// * [currency]
/// * [month]
/// * [revenue] - Exact fixed-decimal money string; never a JSON number
/// * [invoiceCount]
/// * [paidCount]
@BuiltValue()
abstract class MonthlyRevenueResponseDto
    implements
        Built<MonthlyRevenueResponseDto, MonthlyRevenueResponseDtoBuilder> {
  @BuiltValueField(wireName: r'currency')
  String? get currency;

  @BuiltValueField(wireName: r'month')
  String get month;

  /// Exact fixed-decimal money string; never a JSON number
  @BuiltValueField(wireName: r'revenue')
  String get revenue;

  @BuiltValueField(wireName: r'invoice_count')
  num get invoiceCount;

  @BuiltValueField(wireName: r'paid_count')
  num get paidCount;

  MonthlyRevenueResponseDto._();

  factory MonthlyRevenueResponseDto([
    void updates(MonthlyRevenueResponseDtoBuilder b),
  ]) = _$MonthlyRevenueResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(MonthlyRevenueResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<MonthlyRevenueResponseDto> get serializer =>
      _$MonthlyRevenueResponseDtoSerializer();
}

class _$MonthlyRevenueResponseDtoSerializer
    implements PrimitiveSerializer<MonthlyRevenueResponseDto> {
  @override
  final Iterable<Type> types = const [
    MonthlyRevenueResponseDto,
    _$MonthlyRevenueResponseDto,
  ];

  @override
  final String wireName = r'MonthlyRevenueResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    MonthlyRevenueResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'currency';
    yield object.currency == null
        ? null
        : serializers.serialize(
            object.currency,
            specifiedType: const FullType.nullable(String),
          );
    yield r'month';
    yield serializers.serialize(
      object.month,
      specifiedType: const FullType(String),
    );
    yield r'revenue';
    yield serializers.serialize(
      object.revenue,
      specifiedType: const FullType(String),
    );
    yield r'invoice_count';
    yield serializers.serialize(
      object.invoiceCount,
      specifiedType: const FullType(num),
    );
    yield r'paid_count';
    yield serializers.serialize(
      object.paidCount,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    MonthlyRevenueResponseDto object, {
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
    required MonthlyRevenueResponseDtoBuilder result,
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
        case r'month':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.month = valueDes;
          break;
        case r'revenue':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.revenue = valueDes;
          break;
        case r'invoice_count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.invoiceCount = valueDes;
          break;
        case r'paid_count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.paidCount = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  MonthlyRevenueResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = MonthlyRevenueResponseDtoBuilder();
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
