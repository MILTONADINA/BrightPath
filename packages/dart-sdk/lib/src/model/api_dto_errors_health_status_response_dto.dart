//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'api_dto_errors_health_status_response_dto.g.dart';

/// ApiDtoErrorsHealthStatusResponseDto
///
/// Properties:
/// * [status]
/// * [timestamp]
@BuiltValue()
abstract class ApiDtoErrorsHealthStatusResponseDto
    implements
        Built<
          ApiDtoErrorsHealthStatusResponseDto,
          ApiDtoErrorsHealthStatusResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'status')
  String get status;

  @BuiltValueField(wireName: r'timestamp')
  DateTime get timestamp;

  ApiDtoErrorsHealthStatusResponseDto._();

  factory ApiDtoErrorsHealthStatusResponseDto([
    void updates(ApiDtoErrorsHealthStatusResponseDtoBuilder b),
  ]) = _$ApiDtoErrorsHealthStatusResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ApiDtoErrorsHealthStatusResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApiDtoErrorsHealthStatusResponseDto> get serializer =>
      _$ApiDtoErrorsHealthStatusResponseDtoSerializer();
}

class _$ApiDtoErrorsHealthStatusResponseDtoSerializer
    implements PrimitiveSerializer<ApiDtoErrorsHealthStatusResponseDto> {
  @override
  final Iterable<Type> types = const [
    ApiDtoErrorsHealthStatusResponseDto,
    _$ApiDtoErrorsHealthStatusResponseDto,
  ];

  @override
  final String wireName = r'ApiDtoErrorsHealthStatusResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApiDtoErrorsHealthStatusResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(String),
    );
    yield r'timestamp';
    yield serializers.serialize(
      object.timestamp,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ApiDtoErrorsHealthStatusResponseDto object, {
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
    required ApiDtoErrorsHealthStatusResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.status = valueDes;
          break;
        case r'timestamp':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.timestamp = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ApiDtoErrorsHealthStatusResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApiDtoErrorsHealthStatusResponseDtoBuilder();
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
