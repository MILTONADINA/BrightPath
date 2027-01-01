//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'platform_performance_hour_dto.g.dart';

/// PlatformPerformanceHourDto
///
/// Properties:
/// * [requestCount]
/// * [errorCount] - Requests answered with status 500 or above
/// * [averageLatencyMs]
/// * [hour]
@BuiltValue()
abstract class PlatformPerformanceHourDto
    implements
        Built<PlatformPerformanceHourDto, PlatformPerformanceHourDtoBuilder> {
  @BuiltValueField(wireName: r'request_count')
  num get requestCount;

  /// Requests answered with status 500 or above
  @BuiltValueField(wireName: r'error_count')
  num get errorCount;

  @BuiltValueField(wireName: r'average_latency_ms')
  num? get averageLatencyMs;

  @BuiltValueField(wireName: r'hour')
  DateTime get hour;

  PlatformPerformanceHourDto._();

  factory PlatformPerformanceHourDto(
          [void updates(PlatformPerformanceHourDtoBuilder b)]) =
      _$PlatformPerformanceHourDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlatformPerformanceHourDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlatformPerformanceHourDto> get serializer =>
      _$PlatformPerformanceHourDtoSerializer();
}

class _$PlatformPerformanceHourDtoSerializer
    implements PrimitiveSerializer<PlatformPerformanceHourDto> {
  @override
  final Iterable<Type> types = const [
    PlatformPerformanceHourDto,
    _$PlatformPerformanceHourDto
  ];

  @override
  final String wireName = r'PlatformPerformanceHourDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlatformPerformanceHourDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'request_count';
    yield serializers.serialize(
      object.requestCount,
      specifiedType: const FullType(num),
    );
    yield r'error_count';
    yield serializers.serialize(
      object.errorCount,
      specifiedType: const FullType(num),
    );
    yield r'average_latency_ms';
    yield object.averageLatencyMs == null
        ? null
        : serializers.serialize(
            object.averageLatencyMs,
            specifiedType: const FullType.nullable(num),
          );
    yield r'hour';
    yield serializers.serialize(
      object.hour,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PlatformPerformanceHourDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required PlatformPerformanceHourDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'request_count':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.requestCount = valueDes;
          break;
        case r'error_count':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.errorCount = valueDes;
          break;
        case r'average_latency_ms':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(num),
          ) as num?;
          if (valueDes == null) continue;
          result.averageLatencyMs = valueDes;
          break;
        case r'hour':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.hour = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PlatformPerformanceHourDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlatformPerformanceHourDtoBuilder();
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
