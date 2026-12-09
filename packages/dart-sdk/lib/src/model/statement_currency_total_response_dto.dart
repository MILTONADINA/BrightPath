//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'statement_currency_total_response_dto.g.dart';

/// StatementCurrencyTotalResponseDto
///
/// Properties:
/// * [currency]
/// * [totalInvoiced]
/// * [totalPaid]
/// * [totalOutstanding]
@BuiltValue()
abstract class StatementCurrencyTotalResponseDto
    implements
        Built<
          StatementCurrencyTotalResponseDto,
          StatementCurrencyTotalResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'totalInvoiced')
  String get totalInvoiced;

  @BuiltValueField(wireName: r'totalPaid')
  String get totalPaid;

  @BuiltValueField(wireName: r'totalOutstanding')
  String get totalOutstanding;

  StatementCurrencyTotalResponseDto._();

  factory StatementCurrencyTotalResponseDto([
    void updates(StatementCurrencyTotalResponseDtoBuilder b),
  ]) = _$StatementCurrencyTotalResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StatementCurrencyTotalResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StatementCurrencyTotalResponseDto> get serializer =>
      _$StatementCurrencyTotalResponseDtoSerializer();
}

class _$StatementCurrencyTotalResponseDtoSerializer
    implements PrimitiveSerializer<StatementCurrencyTotalResponseDto> {
  @override
  final Iterable<Type> types = const [
    StatementCurrencyTotalResponseDto,
    _$StatementCurrencyTotalResponseDto,
  ];

  @override
  final String wireName = r'StatementCurrencyTotalResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StatementCurrencyTotalResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'totalInvoiced';
    yield serializers.serialize(
      object.totalInvoiced,
      specifiedType: const FullType(String),
    );
    yield r'totalPaid';
    yield serializers.serialize(
      object.totalPaid,
      specifiedType: const FullType(String),
    );
    yield r'totalOutstanding';
    yield serializers.serialize(
      object.totalOutstanding,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StatementCurrencyTotalResponseDto object, {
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
    required StatementCurrencyTotalResponseDtoBuilder result,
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
        case r'totalInvoiced':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.totalInvoiced = valueDes;
          break;
        case r'totalPaid':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.totalPaid = valueDes;
          break;
        case r'totalOutstanding':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.totalOutstanding = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StatementCurrencyTotalResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StatementCurrencyTotalResponseDtoBuilder();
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
