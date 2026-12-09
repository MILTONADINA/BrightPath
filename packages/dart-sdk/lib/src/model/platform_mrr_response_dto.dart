//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'platform_mrr_response_dto.g.dart';

/// PlatformMrrResponseDto
///
/// Properties:
/// * [currentMrr] - Exact fixed-decimal money string; never a JSON number
/// * [previousMrr] - Exact fixed-decimal money string; never a JSON number
/// * [previousMrrCurrency]
/// * [previousMrrUnconvertedCurrencies]
/// * [growthRate]
/// * [projectedArr] - Exact fixed-decimal money string; never a JSON number
@BuiltValue()
abstract class PlatformMrrResponseDto
    implements Built<PlatformMrrResponseDto, PlatformMrrResponseDtoBuilder> {
  /// Exact fixed-decimal money string; never a JSON number
  @BuiltValueField(wireName: r'current_mrr')
  String get currentMrr;

  /// Exact fixed-decimal money string; never a JSON number
  @BuiltValueField(wireName: r'previous_mrr')
  String get previousMrr;

  @BuiltValueField(wireName: r'previous_mrr_currency')
  String get previousMrrCurrency;

  @BuiltValueField(wireName: r'previous_mrr_unconverted_currencies')
  BuiltList<String> get previousMrrUnconvertedCurrencies;

  @BuiltValueField(wireName: r'growth_rate')
  num get growthRate;

  /// Exact fixed-decimal money string; never a JSON number
  @BuiltValueField(wireName: r'projected_arr')
  String get projectedArr;

  PlatformMrrResponseDto._();

  factory PlatformMrrResponseDto([
    void updates(PlatformMrrResponseDtoBuilder b),
  ]) = _$PlatformMrrResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlatformMrrResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlatformMrrResponseDto> get serializer =>
      _$PlatformMrrResponseDtoSerializer();
}

class _$PlatformMrrResponseDtoSerializer
    implements PrimitiveSerializer<PlatformMrrResponseDto> {
  @override
  final Iterable<Type> types = const [
    PlatformMrrResponseDto,
    _$PlatformMrrResponseDto,
  ];

  @override
  final String wireName = r'PlatformMrrResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlatformMrrResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'current_mrr';
    yield serializers.serialize(
      object.currentMrr,
      specifiedType: const FullType(String),
    );
    yield r'previous_mrr';
    yield serializers.serialize(
      object.previousMrr,
      specifiedType: const FullType(String),
    );
    yield r'previous_mrr_currency';
    yield serializers.serialize(
      object.previousMrrCurrency,
      specifiedType: const FullType(String),
    );
    yield r'previous_mrr_unconverted_currencies';
    yield serializers.serialize(
      object.previousMrrUnconvertedCurrencies,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'growth_rate';
    yield serializers.serialize(
      object.growthRate,
      specifiedType: const FullType(num),
    );
    yield r'projected_arr';
    yield serializers.serialize(
      object.projectedArr,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PlatformMrrResponseDto object, {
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
    required PlatformMrrResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'current_mrr':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currentMrr = valueDes;
          break;
        case r'previous_mrr':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.previousMrr = valueDes;
          break;
        case r'previous_mrr_currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.previousMrrCurrency = valueDes;
          break;
        case r'previous_mrr_unconverted_currencies':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.previousMrrUnconvertedCurrencies.replace(valueDes);
          break;
        case r'growth_rate':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.growthRate = valueDes;
          break;
        case r'projected_arr':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.projectedArr = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PlatformMrrResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlatformMrrResponseDtoBuilder();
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
