//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'term_currency_total_dto.g.dart';

/// TermCurrencyTotalDto
///
/// Properties:
/// * [currency]
/// * [totalExpected]
/// * [totalCollected]
/// * [totalOutstanding]
/// * [collectionRate]
@BuiltValue()
abstract class TermCurrencyTotalDto
    implements Built<TermCurrencyTotalDto, TermCurrencyTotalDtoBuilder> {
  @BuiltValueField(wireName: r'currency')
  String? get currency;

  @BuiltValueField(wireName: r'totalExpected')
  String get totalExpected;

  @BuiltValueField(wireName: r'totalCollected')
  String get totalCollected;

  @BuiltValueField(wireName: r'totalOutstanding')
  String get totalOutstanding;

  @BuiltValueField(wireName: r'collectionRate')
  String get collectionRate;

  TermCurrencyTotalDto._();

  factory TermCurrencyTotalDto([void updates(TermCurrencyTotalDtoBuilder b)]) =
      _$TermCurrencyTotalDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TermCurrencyTotalDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TermCurrencyTotalDto> get serializer =>
      _$TermCurrencyTotalDtoSerializer();
}

class _$TermCurrencyTotalDtoSerializer
    implements PrimitiveSerializer<TermCurrencyTotalDto> {
  @override
  final Iterable<Type> types = const [
    TermCurrencyTotalDto,
    _$TermCurrencyTotalDto,
  ];

  @override
  final String wireName = r'TermCurrencyTotalDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TermCurrencyTotalDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'currency';
    yield object.currency == null
        ? null
        : serializers.serialize(
            object.currency,
            specifiedType: const FullType.nullable(String),
          );
    yield r'totalExpected';
    yield serializers.serialize(
      object.totalExpected,
      specifiedType: const FullType(String),
    );
    yield r'totalCollected';
    yield serializers.serialize(
      object.totalCollected,
      specifiedType: const FullType(String),
    );
    yield r'totalOutstanding';
    yield serializers.serialize(
      object.totalOutstanding,
      specifiedType: const FullType(String),
    );
    yield r'collectionRate';
    yield serializers.serialize(
      object.collectionRate,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TermCurrencyTotalDto object, {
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
    required TermCurrencyTotalDtoBuilder result,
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
        case r'totalExpected':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.totalExpected = valueDes;
          break;
        case r'totalCollected':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.totalCollected = valueDes;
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
        case r'collectionRate':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.collectionRate = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TermCurrencyTotalDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TermCurrencyTotalDtoBuilder();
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
