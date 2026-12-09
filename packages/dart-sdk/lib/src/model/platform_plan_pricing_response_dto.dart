//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'platform_plan_pricing_response_dto.g.dart';

/// PlatformPlanPricingResponseDto
///
/// Properties:
/// * [monthly] - Exact fixed-decimal money string; never a JSON number
/// * [annual] - Exact fixed-decimal money string; never a JSON number
@BuiltValue()
abstract class PlatformPlanPricingResponseDto
    implements
        Built<
          PlatformPlanPricingResponseDto,
          PlatformPlanPricingResponseDtoBuilder
        > {
  /// Exact fixed-decimal money string; never a JSON number
  @BuiltValueField(wireName: r'monthly')
  String get monthly;

  /// Exact fixed-decimal money string; never a JSON number
  @BuiltValueField(wireName: r'annual')
  String get annual;

  PlatformPlanPricingResponseDto._();

  factory PlatformPlanPricingResponseDto([
    void updates(PlatformPlanPricingResponseDtoBuilder b),
  ]) = _$PlatformPlanPricingResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlatformPlanPricingResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlatformPlanPricingResponseDto> get serializer =>
      _$PlatformPlanPricingResponseDtoSerializer();
}

class _$PlatformPlanPricingResponseDtoSerializer
    implements PrimitiveSerializer<PlatformPlanPricingResponseDto> {
  @override
  final Iterable<Type> types = const [
    PlatformPlanPricingResponseDto,
    _$PlatformPlanPricingResponseDto,
  ];

  @override
  final String wireName = r'PlatformPlanPricingResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlatformPlanPricingResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'monthly';
    yield serializers.serialize(
      object.monthly,
      specifiedType: const FullType(String),
    );
    yield r'annual';
    yield serializers.serialize(
      object.annual,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PlatformPlanPricingResponseDto object, {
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
    required PlatformPlanPricingResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'monthly':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.monthly = valueDes;
          break;
        case r'annual':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.annual = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PlatformPlanPricingResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlatformPlanPricingResponseDtoBuilder();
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
