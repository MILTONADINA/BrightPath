//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'api_dto_errors_username_validation_response_dto.g.dart';

/// ApiDtoErrorsUsernameValidationResponseDto
///
/// Properties:
/// * [valid] - Whether the username format is acceptable
/// * [available] - Whether the username is free in the tenant
/// * [error] - Constant guidance text; null when valid and available
@BuiltValue()
abstract class ApiDtoErrorsUsernameValidationResponseDto
    implements
        Built<
          ApiDtoErrorsUsernameValidationResponseDto,
          ApiDtoErrorsUsernameValidationResponseDtoBuilder
        > {
  /// Whether the username format is acceptable
  @BuiltValueField(wireName: r'valid')
  bool get valid;

  /// Whether the username is free in the tenant
  @BuiltValueField(wireName: r'available')
  bool get available;

  /// Constant guidance text; null when valid and available
  @BuiltValueField(wireName: r'error')
  String? get error;

  ApiDtoErrorsUsernameValidationResponseDto._();

  factory ApiDtoErrorsUsernameValidationResponseDto([
    void updates(ApiDtoErrorsUsernameValidationResponseDtoBuilder b),
  ]) = _$ApiDtoErrorsUsernameValidationResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ApiDtoErrorsUsernameValidationResponseDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApiDtoErrorsUsernameValidationResponseDto> get serializer =>
      _$ApiDtoErrorsUsernameValidationResponseDtoSerializer();
}

class _$ApiDtoErrorsUsernameValidationResponseDtoSerializer
    implements PrimitiveSerializer<ApiDtoErrorsUsernameValidationResponseDto> {
  @override
  final Iterable<Type> types = const [
    ApiDtoErrorsUsernameValidationResponseDto,
    _$ApiDtoErrorsUsernameValidationResponseDto,
  ];

  @override
  final String wireName = r'ApiDtoErrorsUsernameValidationResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApiDtoErrorsUsernameValidationResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'valid';
    yield serializers.serialize(
      object.valid,
      specifiedType: const FullType(bool),
    );
    yield r'available';
    yield serializers.serialize(
      object.available,
      specifiedType: const FullType(bool),
    );
    yield r'error';
    yield object.error == null
        ? null
        : serializers.serialize(
            object.error,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    ApiDtoErrorsUsernameValidationResponseDto object, {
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
    required ApiDtoErrorsUsernameValidationResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'valid':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.valid = valueDes;
          break;
        case r'available':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.available = valueDes;
          break;
        case r'error':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.error = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ApiDtoErrorsUsernameValidationResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApiDtoErrorsUsernameValidationResponseDtoBuilder();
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
