//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'analytics_insights_refresh_response_dto.g.dart';

/// AnalyticsInsightsRefreshResponseDto
///
/// Properties:
/// * [cleared] - Whether a tenant-scoped cache was cleared
@BuiltValue()
abstract class AnalyticsInsightsRefreshResponseDto
    implements
        Built<
          AnalyticsInsightsRefreshResponseDto,
          AnalyticsInsightsRefreshResponseDtoBuilder
        > {
  /// Whether a tenant-scoped cache was cleared
  @BuiltValueField(wireName: r'cleared')
  bool get cleared;

  AnalyticsInsightsRefreshResponseDto._();

  factory AnalyticsInsightsRefreshResponseDto([
    void updates(AnalyticsInsightsRefreshResponseDtoBuilder b),
  ]) = _$AnalyticsInsightsRefreshResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AnalyticsInsightsRefreshResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AnalyticsInsightsRefreshResponseDto> get serializer =>
      _$AnalyticsInsightsRefreshResponseDtoSerializer();
}

class _$AnalyticsInsightsRefreshResponseDtoSerializer
    implements PrimitiveSerializer<AnalyticsInsightsRefreshResponseDto> {
  @override
  final Iterable<Type> types = const [
    AnalyticsInsightsRefreshResponseDto,
    _$AnalyticsInsightsRefreshResponseDto,
  ];

  @override
  final String wireName = r'AnalyticsInsightsRefreshResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AnalyticsInsightsRefreshResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'cleared';
    yield serializers.serialize(
      object.cleared,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AnalyticsInsightsRefreshResponseDto object, {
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
    required AnalyticsInsightsRefreshResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'cleared':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.cleared = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AnalyticsInsightsRefreshResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AnalyticsInsightsRefreshResponseDtoBuilder();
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
