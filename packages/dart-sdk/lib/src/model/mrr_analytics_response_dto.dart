//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'mrr_analytics_response_dto.g.dart';

/// MrrAnalyticsResponseDto
///
/// Properties:
/// * [currency]
/// * [currentMrr] - Exact fixed-decimal money string; never a JSON number
/// * [previousMrr] - Exact fixed-decimal money string; never a JSON number
/// * [growthPercentage]
@BuiltValue()
abstract class MrrAnalyticsResponseDto
    implements Built<MrrAnalyticsResponseDto, MrrAnalyticsResponseDtoBuilder> {
  @BuiltValueField(wireName: r'currency')
  String? get currency;

  /// Exact fixed-decimal money string; never a JSON number
  @BuiltValueField(wireName: r'current_mrr')
  String get currentMrr;

  /// Exact fixed-decimal money string; never a JSON number
  @BuiltValueField(wireName: r'previous_mrr')
  String get previousMrr;

  @BuiltValueField(wireName: r'growth_percentage')
  num get growthPercentage;

  MrrAnalyticsResponseDto._();

  factory MrrAnalyticsResponseDto([
    void updates(MrrAnalyticsResponseDtoBuilder b),
  ]) = _$MrrAnalyticsResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(MrrAnalyticsResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<MrrAnalyticsResponseDto> get serializer =>
      _$MrrAnalyticsResponseDtoSerializer();
}

class _$MrrAnalyticsResponseDtoSerializer
    implements PrimitiveSerializer<MrrAnalyticsResponseDto> {
  @override
  final Iterable<Type> types = const [
    MrrAnalyticsResponseDto,
    _$MrrAnalyticsResponseDto,
  ];

  @override
  final String wireName = r'MrrAnalyticsResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    MrrAnalyticsResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'currency';
    yield object.currency == null
        ? null
        : serializers.serialize(
            object.currency,
            specifiedType: const FullType.nullable(String),
          );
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
    yield r'growth_percentage';
    yield serializers.serialize(
      object.growthPercentage,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    MrrAnalyticsResponseDto object, {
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
    required MrrAnalyticsResponseDtoBuilder result,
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
        case r'growth_percentage':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.growthPercentage = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  MrrAnalyticsResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = MrrAnalyticsResponseDtoBuilder();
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
