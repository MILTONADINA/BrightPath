//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/analytics_insight_response_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'analytics_insights_response_dto.g.dart';

/// AnalyticsInsightsResponseDto
///
/// Properties:
/// * [insights]
@BuiltValue()
abstract class AnalyticsInsightsResponseDto
    implements
        Built<
          AnalyticsInsightsResponseDto,
          AnalyticsInsightsResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'insights')
  BuiltList<AnalyticsInsightResponseDto> get insights;

  AnalyticsInsightsResponseDto._();

  factory AnalyticsInsightsResponseDto([
    void updates(AnalyticsInsightsResponseDtoBuilder b),
  ]) = _$AnalyticsInsightsResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AnalyticsInsightsResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AnalyticsInsightsResponseDto> get serializer =>
      _$AnalyticsInsightsResponseDtoSerializer();
}

class _$AnalyticsInsightsResponseDtoSerializer
    implements PrimitiveSerializer<AnalyticsInsightsResponseDto> {
  @override
  final Iterable<Type> types = const [
    AnalyticsInsightsResponseDto,
    _$AnalyticsInsightsResponseDto,
  ];

  @override
  final String wireName = r'AnalyticsInsightsResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AnalyticsInsightsResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'insights';
    yield serializers.serialize(
      object.insights,
      specifiedType: const FullType(BuiltList, [
        FullType(AnalyticsInsightResponseDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AnalyticsInsightsResponseDto object, {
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
    required AnalyticsInsightsResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'insights':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AnalyticsInsightResponseDto),
                    ]),
                  )
                  as BuiltList<AnalyticsInsightResponseDto>;
          result.insights.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AnalyticsInsightsResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AnalyticsInsightsResponseDtoBuilder();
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
