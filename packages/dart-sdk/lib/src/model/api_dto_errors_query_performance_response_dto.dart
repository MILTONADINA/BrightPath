//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'api_dto_errors_query_performance_response_dto.g.dart';

/// ApiDtoErrorsQueryPerformanceResponseDto
///
/// Properties:
/// * [slowQueries]
/// * [totalChecked]
@BuiltValue()
abstract class ApiDtoErrorsQueryPerformanceResponseDto
    implements
        Built<
          ApiDtoErrorsQueryPerformanceResponseDto,
          ApiDtoErrorsQueryPerformanceResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'slowQueries')
  int get slowQueries;

  @BuiltValueField(wireName: r'totalChecked')
  int get totalChecked;

  ApiDtoErrorsQueryPerformanceResponseDto._();

  factory ApiDtoErrorsQueryPerformanceResponseDto([
    void updates(ApiDtoErrorsQueryPerformanceResponseDtoBuilder b),
  ]) = _$ApiDtoErrorsQueryPerformanceResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ApiDtoErrorsQueryPerformanceResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApiDtoErrorsQueryPerformanceResponseDto> get serializer =>
      _$ApiDtoErrorsQueryPerformanceResponseDtoSerializer();
}

class _$ApiDtoErrorsQueryPerformanceResponseDtoSerializer
    implements PrimitiveSerializer<ApiDtoErrorsQueryPerformanceResponseDto> {
  @override
  final Iterable<Type> types = const [
    ApiDtoErrorsQueryPerformanceResponseDto,
    _$ApiDtoErrorsQueryPerformanceResponseDto,
  ];

  @override
  final String wireName = r'ApiDtoErrorsQueryPerformanceResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApiDtoErrorsQueryPerformanceResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'slowQueries';
    yield serializers.serialize(
      object.slowQueries,
      specifiedType: const FullType(int),
    );
    yield r'totalChecked';
    yield serializers.serialize(
      object.totalChecked,
      specifiedType: const FullType(int),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ApiDtoErrorsQueryPerformanceResponseDto object, {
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
    required ApiDtoErrorsQueryPerformanceResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'slowQueries':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.slowQueries = valueDes;
          break;
        case r'totalChecked':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.totalChecked = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ApiDtoErrorsQueryPerformanceResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApiDtoErrorsQueryPerformanceResponseDtoBuilder();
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
