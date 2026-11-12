//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'api_dto_errors_database_performance_dto.g.dart';

/// ApiDtoErrorsDatabasePerformanceDto
///
/// Properties:
/// * [averageResponseTime] - Milliseconds
/// * [slowQueries]
@BuiltValue()
abstract class ApiDtoErrorsDatabasePerformanceDto
    implements
        Built<
          ApiDtoErrorsDatabasePerformanceDto,
          ApiDtoErrorsDatabasePerformanceDtoBuilder
        > {
  /// Milliseconds
  @BuiltValueField(wireName: r'averageResponseTime')
  int get averageResponseTime;

  @BuiltValueField(wireName: r'slowQueries')
  int get slowQueries;

  ApiDtoErrorsDatabasePerformanceDto._();

  factory ApiDtoErrorsDatabasePerformanceDto([
    void updates(ApiDtoErrorsDatabasePerformanceDtoBuilder b),
  ]) = _$ApiDtoErrorsDatabasePerformanceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ApiDtoErrorsDatabasePerformanceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApiDtoErrorsDatabasePerformanceDto> get serializer =>
      _$ApiDtoErrorsDatabasePerformanceDtoSerializer();
}

class _$ApiDtoErrorsDatabasePerformanceDtoSerializer
    implements PrimitiveSerializer<ApiDtoErrorsDatabasePerformanceDto> {
  @override
  final Iterable<Type> types = const [
    ApiDtoErrorsDatabasePerformanceDto,
    _$ApiDtoErrorsDatabasePerformanceDto,
  ];

  @override
  final String wireName = r'ApiDtoErrorsDatabasePerformanceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApiDtoErrorsDatabasePerformanceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'averageResponseTime';
    yield serializers.serialize(
      object.averageResponseTime,
      specifiedType: const FullType(int),
    );
    yield r'slowQueries';
    yield serializers.serialize(
      object.slowQueries,
      specifiedType: const FullType(int),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ApiDtoErrorsDatabasePerformanceDto object, {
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
    required ApiDtoErrorsDatabasePerformanceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'averageResponseTime':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.averageResponseTime = valueDes;
          break;
        case r'slowQueries':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.slowQueries = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ApiDtoErrorsDatabasePerformanceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApiDtoErrorsDatabasePerformanceDtoBuilder();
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
