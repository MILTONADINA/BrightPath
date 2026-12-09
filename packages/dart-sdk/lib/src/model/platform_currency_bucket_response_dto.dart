//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'platform_currency_bucket_response_dto.g.dart';

/// PlatformCurrencyBucketResponseDto
///
/// Properties:
/// * [currency]
/// * [revenue] - Exact fixed-decimal money string; never a JSON number
@BuiltValue()
abstract class PlatformCurrencyBucketResponseDto
    implements
        Built<
          PlatformCurrencyBucketResponseDto,
          PlatformCurrencyBucketResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'currency')
  String get currency;

  /// Exact fixed-decimal money string; never a JSON number
  @BuiltValueField(wireName: r'revenue')
  String get revenue;

  PlatformCurrencyBucketResponseDto._();

  factory PlatformCurrencyBucketResponseDto([
    void updates(PlatformCurrencyBucketResponseDtoBuilder b),
  ]) = _$PlatformCurrencyBucketResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlatformCurrencyBucketResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlatformCurrencyBucketResponseDto> get serializer =>
      _$PlatformCurrencyBucketResponseDtoSerializer();
}

class _$PlatformCurrencyBucketResponseDtoSerializer
    implements PrimitiveSerializer<PlatformCurrencyBucketResponseDto> {
  @override
  final Iterable<Type> types = const [
    PlatformCurrencyBucketResponseDto,
    _$PlatformCurrencyBucketResponseDto,
  ];

  @override
  final String wireName = r'PlatformCurrencyBucketResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlatformCurrencyBucketResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'revenue';
    yield serializers.serialize(
      object.revenue,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PlatformCurrencyBucketResponseDto object, {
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
    required PlatformCurrencyBucketResponseDtoBuilder result,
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
        case r'revenue':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.revenue = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PlatformCurrencyBucketResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlatformCurrencyBucketResponseDtoBuilder();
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
