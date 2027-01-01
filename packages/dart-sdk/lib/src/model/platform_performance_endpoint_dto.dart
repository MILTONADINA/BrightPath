//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'platform_performance_endpoint_dto.g.dart';

/// PlatformPerformanceEndpointDto
///
/// Properties:
/// * [requestCount]
/// * [errorCount] - Requests answered with status 500 or above
/// * [averageLatencyMs]
/// * [method]
/// * [route] - Route template
/// * [maxLatencyMs]
@BuiltValue()
abstract class PlatformPerformanceEndpointDto
    implements
        Built<PlatformPerformanceEndpointDto,
            PlatformPerformanceEndpointDtoBuilder> {
  @BuiltValueField(wireName: r'request_count')
  num get requestCount;

  /// Requests answered with status 500 or above
  @BuiltValueField(wireName: r'error_count')
  num get errorCount;

  @BuiltValueField(wireName: r'average_latency_ms')
  num? get averageLatencyMs;

  @BuiltValueField(wireName: r'method')
  String get method;

  /// Route template
  @BuiltValueField(wireName: r'route')
  String get route;

  @BuiltValueField(wireName: r'max_latency_ms')
  num get maxLatencyMs;

  PlatformPerformanceEndpointDto._();

  factory PlatformPerformanceEndpointDto(
          [void updates(PlatformPerformanceEndpointDtoBuilder b)]) =
      _$PlatformPerformanceEndpointDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlatformPerformanceEndpointDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlatformPerformanceEndpointDto> get serializer =>
      _$PlatformPerformanceEndpointDtoSerializer();
}

class _$PlatformPerformanceEndpointDtoSerializer
    implements PrimitiveSerializer<PlatformPerformanceEndpointDto> {
  @override
  final Iterable<Type> types = const [
    PlatformPerformanceEndpointDto,
    _$PlatformPerformanceEndpointDto
  ];

  @override
  final String wireName = r'PlatformPerformanceEndpointDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlatformPerformanceEndpointDto object, {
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
    yield r'method';
    yield serializers.serialize(
      object.method,
      specifiedType: const FullType(String),
    );
    yield r'route';
    yield serializers.serialize(
      object.route,
      specifiedType: const FullType(String),
    );
    yield r'max_latency_ms';
    yield serializers.serialize(
      object.maxLatencyMs,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PlatformPerformanceEndpointDto object, {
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
    required PlatformPerformanceEndpointDtoBuilder result,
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
        case r'method':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.method = valueDes;
          break;
        case r'route':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.route = valueDes;
          break;
        case r'max_latency_ms':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.maxLatencyMs = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PlatformPerformanceEndpointDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlatformPerformanceEndpointDtoBuilder();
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
