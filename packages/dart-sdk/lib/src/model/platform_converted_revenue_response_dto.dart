//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/platform_currency_bucket_response_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'platform_converted_revenue_response_dto.g.dart';

/// PlatformConvertedRevenueResponseDto
///
/// Properties:
/// * [revenue] - Exact fixed-decimal money string; never a JSON number
/// * [currency]
/// * [byCurrency]
/// * [mixedCurrency] - Whether more than one native currency contributed
/// * [unconvertedCurrencies]
@BuiltValue()
abstract class PlatformConvertedRevenueResponseDto
    implements
        Built<
          PlatformConvertedRevenueResponseDto,
          PlatformConvertedRevenueResponseDtoBuilder
        > {
  /// Exact fixed-decimal money string; never a JSON number
  @BuiltValueField(wireName: r'revenue')
  String get revenue;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'byCurrency')
  BuiltList<PlatformCurrencyBucketResponseDto> get byCurrency;

  /// Whether more than one native currency contributed
  @BuiltValueField(wireName: r'mixedCurrency')
  bool get mixedCurrency;

  @BuiltValueField(wireName: r'unconvertedCurrencies')
  BuiltList<String> get unconvertedCurrencies;

  PlatformConvertedRevenueResponseDto._();

  factory PlatformConvertedRevenueResponseDto([
    void updates(PlatformConvertedRevenueResponseDtoBuilder b),
  ]) = _$PlatformConvertedRevenueResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlatformConvertedRevenueResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlatformConvertedRevenueResponseDto> get serializer =>
      _$PlatformConvertedRevenueResponseDtoSerializer();
}

class _$PlatformConvertedRevenueResponseDtoSerializer
    implements PrimitiveSerializer<PlatformConvertedRevenueResponseDto> {
  @override
  final Iterable<Type> types = const [
    PlatformConvertedRevenueResponseDto,
    _$PlatformConvertedRevenueResponseDto,
  ];

  @override
  final String wireName = r'PlatformConvertedRevenueResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlatformConvertedRevenueResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'revenue';
    yield serializers.serialize(
      object.revenue,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'byCurrency';
    yield serializers.serialize(
      object.byCurrency,
      specifiedType: const FullType(BuiltList, [
        FullType(PlatformCurrencyBucketResponseDto),
      ]),
    );
    yield r'mixedCurrency';
    yield serializers.serialize(
      object.mixedCurrency,
      specifiedType: const FullType(bool),
    );
    yield r'unconvertedCurrencies';
    yield serializers.serialize(
      object.unconvertedCurrencies,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PlatformConvertedRevenueResponseDto object, {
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
    required PlatformConvertedRevenueResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'revenue':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.revenue = valueDes;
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
        case r'byCurrency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(PlatformCurrencyBucketResponseDto),
                    ]),
                  )
                  as BuiltList<PlatformCurrencyBucketResponseDto>;
          result.byCurrency.replace(valueDes);
          break;
        case r'mixedCurrency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.mixedCurrency = valueDes;
          break;
        case r'unconvertedCurrencies':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.unconvertedCurrencies.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PlatformConvertedRevenueResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlatformConvertedRevenueResponseDtoBuilder();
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
