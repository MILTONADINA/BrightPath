//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'api_dto_errors_database_connectivity_response_dto.g.dart';

/// ApiDtoErrorsDatabaseConnectivityResponseDto
///
/// Properties:
/// * [connected] - Whether SELECT 1 succeeded
@BuiltValue()
abstract class ApiDtoErrorsDatabaseConnectivityResponseDto
    implements
        Built<
          ApiDtoErrorsDatabaseConnectivityResponseDto,
          ApiDtoErrorsDatabaseConnectivityResponseDtoBuilder
        > {
  /// Whether SELECT 1 succeeded
  @BuiltValueField(wireName: r'connected')
  bool get connected;

  ApiDtoErrorsDatabaseConnectivityResponseDto._();

  factory ApiDtoErrorsDatabaseConnectivityResponseDto([
    void updates(ApiDtoErrorsDatabaseConnectivityResponseDtoBuilder b),
  ]) = _$ApiDtoErrorsDatabaseConnectivityResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ApiDtoErrorsDatabaseConnectivityResponseDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApiDtoErrorsDatabaseConnectivityResponseDto>
  get serializer => _$ApiDtoErrorsDatabaseConnectivityResponseDtoSerializer();
}

class _$ApiDtoErrorsDatabaseConnectivityResponseDtoSerializer
    implements
        PrimitiveSerializer<ApiDtoErrorsDatabaseConnectivityResponseDto> {
  @override
  final Iterable<Type> types = const [
    ApiDtoErrorsDatabaseConnectivityResponseDto,
    _$ApiDtoErrorsDatabaseConnectivityResponseDto,
  ];

  @override
  final String wireName = r'ApiDtoErrorsDatabaseConnectivityResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApiDtoErrorsDatabaseConnectivityResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'connected';
    yield serializers.serialize(
      object.connected,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ApiDtoErrorsDatabaseConnectivityResponseDto object, {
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
    required ApiDtoErrorsDatabaseConnectivityResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'connected':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.connected = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ApiDtoErrorsDatabaseConnectivityResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApiDtoErrorsDatabaseConnectivityResponseDtoBuilder();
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
