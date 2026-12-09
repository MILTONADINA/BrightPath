//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'api_dto_errors_username_exists_response_dto.g.dart';

/// ApiDtoErrorsUsernameExistsResponseDto
///
/// Properties:
/// * [exists] - Whether the username is taken in the tenant
@BuiltValue()
abstract class ApiDtoErrorsUsernameExistsResponseDto
    implements
        Built<
          ApiDtoErrorsUsernameExistsResponseDto,
          ApiDtoErrorsUsernameExistsResponseDtoBuilder
        > {
  /// Whether the username is taken in the tenant
  @BuiltValueField(wireName: r'exists')
  bool get exists;

  ApiDtoErrorsUsernameExistsResponseDto._();

  factory ApiDtoErrorsUsernameExistsResponseDto([
    void updates(ApiDtoErrorsUsernameExistsResponseDtoBuilder b),
  ]) = _$ApiDtoErrorsUsernameExistsResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ApiDtoErrorsUsernameExistsResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApiDtoErrorsUsernameExistsResponseDto> get serializer =>
      _$ApiDtoErrorsUsernameExistsResponseDtoSerializer();
}

class _$ApiDtoErrorsUsernameExistsResponseDtoSerializer
    implements PrimitiveSerializer<ApiDtoErrorsUsernameExistsResponseDto> {
  @override
  final Iterable<Type> types = const [
    ApiDtoErrorsUsernameExistsResponseDto,
    _$ApiDtoErrorsUsernameExistsResponseDto,
  ];

  @override
  final String wireName = r'ApiDtoErrorsUsernameExistsResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApiDtoErrorsUsernameExistsResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'exists';
    yield serializers.serialize(
      object.exists,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ApiDtoErrorsUsernameExistsResponseDto object, {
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
    required ApiDtoErrorsUsernameExistsResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'exists':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.exists = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ApiDtoErrorsUsernameExistsResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApiDtoErrorsUsernameExistsResponseDtoBuilder();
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
