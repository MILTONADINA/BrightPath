//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'api_dto_errors_verify_verification_response_dto.g.dart';

/// ApiDtoErrorsVerifyVerificationResponseDto
///
/// Properties:
/// * [success]
/// * [error]
/// * [message]
/// * [attemptsRemaining]
@BuiltValue()
abstract class ApiDtoErrorsVerifyVerificationResponseDto
    implements
        Built<
          ApiDtoErrorsVerifyVerificationResponseDto,
          ApiDtoErrorsVerifyVerificationResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'error')
  String? get error;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'attempts_remaining')
  int? get attemptsRemaining;

  ApiDtoErrorsVerifyVerificationResponseDto._();

  factory ApiDtoErrorsVerifyVerificationResponseDto([
    void updates(ApiDtoErrorsVerifyVerificationResponseDtoBuilder b),
  ]) = _$ApiDtoErrorsVerifyVerificationResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ApiDtoErrorsVerifyVerificationResponseDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApiDtoErrorsVerifyVerificationResponseDto> get serializer =>
      _$ApiDtoErrorsVerifyVerificationResponseDtoSerializer();
}

class _$ApiDtoErrorsVerifyVerificationResponseDtoSerializer
    implements PrimitiveSerializer<ApiDtoErrorsVerifyVerificationResponseDto> {
  @override
  final Iterable<Type> types = const [
    ApiDtoErrorsVerifyVerificationResponseDto,
    _$ApiDtoErrorsVerifyVerificationResponseDto,
  ];

  @override
  final String wireName = r'ApiDtoErrorsVerifyVerificationResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApiDtoErrorsVerifyVerificationResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'success';
    yield serializers.serialize(
      object.success,
      specifiedType: const FullType(bool),
    );
    if (object.error != null) {
      yield r'error';
      yield serializers.serialize(
        object.error,
        specifiedType: const FullType(String),
      );
    }
    if (object.message != null) {
      yield r'message';
      yield serializers.serialize(
        object.message,
        specifiedType: const FullType(String),
      );
    }
    if (object.attemptsRemaining != null) {
      yield r'attempts_remaining';
      yield serializers.serialize(
        object.attemptsRemaining,
        specifiedType: const FullType(int),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    ApiDtoErrorsVerifyVerificationResponseDto object, {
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
    required ApiDtoErrorsVerifyVerificationResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'success':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.success = valueDes;
          break;
        case r'error':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.error = valueDes;
          break;
        case r'message':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.message = valueDes;
          break;
        case r'attempts_remaining':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.attemptsRemaining = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ApiDtoErrorsVerifyVerificationResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApiDtoErrorsVerifyVerificationResponseDtoBuilder();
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
