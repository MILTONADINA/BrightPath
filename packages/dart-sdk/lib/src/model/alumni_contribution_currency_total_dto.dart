//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_contribution_currency_total_dto.g.dart';

/// AlumniContributionCurrencyTotalDto
///
/// Properties:
/// * [currency] - ISO-4217 currency code
/// * [amount] - Exact decimal total of settled amounts in this currency
/// * [count] - Settled records in this currency
@BuiltValue()
abstract class AlumniContributionCurrencyTotalDto
    implements
        Built<
          AlumniContributionCurrencyTotalDto,
          AlumniContributionCurrencyTotalDtoBuilder
        > {
  /// ISO-4217 currency code
  @BuiltValueField(wireName: r'currency')
  String get currency;

  /// Exact decimal total of settled amounts in this currency
  @BuiltValueField(wireName: r'amount')
  String get amount;

  /// Settled records in this currency
  @BuiltValueField(wireName: r'count')
  num get count;

  AlumniContributionCurrencyTotalDto._();

  factory AlumniContributionCurrencyTotalDto([
    void updates(AlumniContributionCurrencyTotalDtoBuilder b),
  ]) = _$AlumniContributionCurrencyTotalDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniContributionCurrencyTotalDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniContributionCurrencyTotalDto> get serializer =>
      _$AlumniContributionCurrencyTotalDtoSerializer();
}

class _$AlumniContributionCurrencyTotalDtoSerializer
    implements PrimitiveSerializer<AlumniContributionCurrencyTotalDto> {
  @override
  final Iterable<Type> types = const [
    AlumniContributionCurrencyTotalDto,
    _$AlumniContributionCurrencyTotalDto,
  ];

  @override
  final String wireName = r'AlumniContributionCurrencyTotalDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniContributionCurrencyTotalDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'amount';
    yield serializers.serialize(
      object.amount,
      specifiedType: const FullType(String),
    );
    yield r'count';
    yield serializers.serialize(
      object.count,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniContributionCurrencyTotalDto object, {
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
    required AlumniContributionCurrencyTotalDtoBuilder result,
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
                    specifiedType: const FullType(String),
                  )
                  as String;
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
        case r'count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.count = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniContributionCurrencyTotalDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniContributionCurrencyTotalDtoBuilder();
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
