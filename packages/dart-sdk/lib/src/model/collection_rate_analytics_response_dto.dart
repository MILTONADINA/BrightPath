//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'collection_rate_analytics_response_dto.g.dart';

/// CollectionRateAnalyticsResponseDto
///
/// Properties:
/// * [currency]
/// * [collectionRate]
/// * [totalInvoiced] - Exact fixed-decimal money string; never a JSON number
/// * [totalCollected] - Exact fixed-decimal money string; never a JSON number
@BuiltValue()
abstract class CollectionRateAnalyticsResponseDto
    implements
        Built<
          CollectionRateAnalyticsResponseDto,
          CollectionRateAnalyticsResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'currency')
  String? get currency;

  @BuiltValueField(wireName: r'collection_rate')
  num get collectionRate;

  /// Exact fixed-decimal money string; never a JSON number
  @BuiltValueField(wireName: r'total_invoiced')
  String get totalInvoiced;

  /// Exact fixed-decimal money string; never a JSON number
  @BuiltValueField(wireName: r'total_collected')
  String get totalCollected;

  CollectionRateAnalyticsResponseDto._();

  factory CollectionRateAnalyticsResponseDto([
    void updates(CollectionRateAnalyticsResponseDtoBuilder b),
  ]) = _$CollectionRateAnalyticsResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CollectionRateAnalyticsResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CollectionRateAnalyticsResponseDto> get serializer =>
      _$CollectionRateAnalyticsResponseDtoSerializer();
}

class _$CollectionRateAnalyticsResponseDtoSerializer
    implements PrimitiveSerializer<CollectionRateAnalyticsResponseDto> {
  @override
  final Iterable<Type> types = const [
    CollectionRateAnalyticsResponseDto,
    _$CollectionRateAnalyticsResponseDto,
  ];

  @override
  final String wireName = r'CollectionRateAnalyticsResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CollectionRateAnalyticsResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'currency';
    yield object.currency == null
        ? null
        : serializers.serialize(
            object.currency,
            specifiedType: const FullType.nullable(String),
          );
    yield r'collection_rate';
    yield serializers.serialize(
      object.collectionRate,
      specifiedType: const FullType(num),
    );
    yield r'total_invoiced';
    yield serializers.serialize(
      object.totalInvoiced,
      specifiedType: const FullType(String),
    );
    yield r'total_collected';
    yield serializers.serialize(
      object.totalCollected,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CollectionRateAnalyticsResponseDto object, {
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
    required CollectionRateAnalyticsResponseDtoBuilder result,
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
        case r'collection_rate':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.collectionRate = valueDes;
          break;
        case r'total_invoiced':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.totalInvoiced = valueDes;
          break;
        case r'total_collected':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.totalCollected = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CollectionRateAnalyticsResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CollectionRateAnalyticsResponseDtoBuilder();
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
