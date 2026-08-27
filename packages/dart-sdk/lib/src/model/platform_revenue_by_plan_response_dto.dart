//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'platform_revenue_by_plan_response_dto.g.dart';

/// PlatformRevenueByPlanResponseDto
///
/// Properties:
/// * [name]
/// * [tier]
/// * [count]
/// * [planName]
/// * [planId]
/// * [revenue] - Exact fixed-decimal money string; never a JSON number
/// * [subscriberCount]
/// * [percentage]
@BuiltValue()
abstract class PlatformRevenueByPlanResponseDto
    implements
        Built<
          PlatformRevenueByPlanResponseDto,
          PlatformRevenueByPlanResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'tier')
  String get tier;

  @BuiltValueField(wireName: r'count')
  num get count;

  @BuiltValueField(wireName: r'plan_name')
  String get planName;

  @BuiltValueField(wireName: r'plan_id')
  String get planId;

  /// Exact fixed-decimal money string; never a JSON number
  @BuiltValueField(wireName: r'revenue')
  String get revenue;

  @BuiltValueField(wireName: r'subscriber_count')
  num get subscriberCount;

  @BuiltValueField(wireName: r'percentage')
  num get percentage;

  PlatformRevenueByPlanResponseDto._();

  factory PlatformRevenueByPlanResponseDto([
    void updates(PlatformRevenueByPlanResponseDtoBuilder b),
  ]) = _$PlatformRevenueByPlanResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlatformRevenueByPlanResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlatformRevenueByPlanResponseDto> get serializer =>
      _$PlatformRevenueByPlanResponseDtoSerializer();
}

class _$PlatformRevenueByPlanResponseDtoSerializer
    implements PrimitiveSerializer<PlatformRevenueByPlanResponseDto> {
  @override
  final Iterable<Type> types = const [
    PlatformRevenueByPlanResponseDto,
    _$PlatformRevenueByPlanResponseDto,
  ];

  @override
  final String wireName = r'PlatformRevenueByPlanResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlatformRevenueByPlanResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'tier';
    yield serializers.serialize(
      object.tier,
      specifiedType: const FullType(String),
    );
    yield r'count';
    yield serializers.serialize(
      object.count,
      specifiedType: const FullType(num),
    );
    yield r'plan_name';
    yield serializers.serialize(
      object.planName,
      specifiedType: const FullType(String),
    );
    yield r'plan_id';
    yield serializers.serialize(
      object.planId,
      specifiedType: const FullType(String),
    );
    yield r'revenue';
    yield serializers.serialize(
      object.revenue,
      specifiedType: const FullType(String),
    );
    yield r'subscriber_count';
    yield serializers.serialize(
      object.subscriberCount,
      specifiedType: const FullType(num),
    );
    yield r'percentage';
    yield serializers.serialize(
      object.percentage,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PlatformRevenueByPlanResponseDto object, {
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
    required PlatformRevenueByPlanResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'tier':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tier = valueDes;
          break;
        case r'count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.count = valueDes;
          break;
        case r'plan_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.planName = valueDes;
          break;
        case r'plan_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.planId = valueDes;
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
        case r'subscriber_count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.subscriberCount = valueDes;
          break;
        case r'percentage':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.percentage = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PlatformRevenueByPlanResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlatformRevenueByPlanResponseDtoBuilder();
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
