//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/platform_performance_hour_dto.dart';
import 'package:brightpath_api/src/model/platform_performance_endpoint_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'platform_performance_dto.g.dart';

/// PlatformPerformanceDto
///
/// Properties:
/// * [requestCount]
/// * [errorCount] - Requests answered with status 500 or above
/// * [averageLatencyMs]
/// * [windowHours]
/// * [hourly]
/// * [endpoints]
/// * [endpointsTruncated]
@BuiltValue()
abstract class PlatformPerformanceDto
    implements Built<PlatformPerformanceDto, PlatformPerformanceDtoBuilder> {
  @BuiltValueField(wireName: r'request_count')
  num get requestCount;

  /// Requests answered with status 500 or above
  @BuiltValueField(wireName: r'error_count')
  num get errorCount;

  @BuiltValueField(wireName: r'average_latency_ms')
  num? get averageLatencyMs;

  @BuiltValueField(wireName: r'window_hours')
  num get windowHours;

  @BuiltValueField(wireName: r'hourly')
  BuiltList<PlatformPerformanceHourDto> get hourly;

  @BuiltValueField(wireName: r'endpoints')
  BuiltList<PlatformPerformanceEndpointDto> get endpoints;

  @BuiltValueField(wireName: r'endpoints_truncated')
  bool get endpointsTruncated;

  PlatformPerformanceDto._();

  factory PlatformPerformanceDto(
          [void updates(PlatformPerformanceDtoBuilder b)]) =
      _$PlatformPerformanceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlatformPerformanceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlatformPerformanceDto> get serializer =>
      _$PlatformPerformanceDtoSerializer();
}

class _$PlatformPerformanceDtoSerializer
    implements PrimitiveSerializer<PlatformPerformanceDto> {
  @override
  final Iterable<Type> types = const [
    PlatformPerformanceDto,
    _$PlatformPerformanceDto
  ];

  @override
  final String wireName = r'PlatformPerformanceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlatformPerformanceDto object, {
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
    yield r'window_hours';
    yield serializers.serialize(
      object.windowHours,
      specifiedType: const FullType(num),
    );
    yield r'hourly';
    yield serializers.serialize(
      object.hourly,
      specifiedType:
          const FullType(BuiltList, [FullType(PlatformPerformanceHourDto)]),
    );
    yield r'endpoints';
    yield serializers.serialize(
      object.endpoints,
      specifiedType:
          const FullType(BuiltList, [FullType(PlatformPerformanceEndpointDto)]),
    );
    yield r'endpoints_truncated';
    yield serializers.serialize(
      object.endpointsTruncated,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PlatformPerformanceDto object, {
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
    required PlatformPerformanceDtoBuilder result,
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
        case r'window_hours':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.windowHours = valueDes;
          break;
        case r'hourly':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(PlatformPerformanceHourDto)]),
          ) as BuiltList<PlatformPerformanceHourDto>;
          result.hourly.replace(valueDes);
          break;
        case r'endpoints':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(PlatformPerformanceEndpointDto)]),
          ) as BuiltList<PlatformPerformanceEndpointDto>;
          result.endpoints.replace(valueDes);
          break;
        case r'endpoints_truncated':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.endpointsTruncated = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PlatformPerformanceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlatformPerformanceDtoBuilder();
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
