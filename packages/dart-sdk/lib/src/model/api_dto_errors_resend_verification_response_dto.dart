//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'api_dto_errors_resend_verification_response_dto.g.dart';

/// ApiDtoErrorsResendVerificationResponseDto
///
/// Properties:
/// * [success]
/// * [challengeId]
/// * [code] - Echoed ONLY in an explicit test runtime; never in production
/// * [error]
/// * [message]
/// * [retryAfterSeconds]
@BuiltValue()
abstract class ApiDtoErrorsResendVerificationResponseDto
    implements
        Built<
          ApiDtoErrorsResendVerificationResponseDto,
          ApiDtoErrorsResendVerificationResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'challengeId')
  String? get challengeId;

  /// Echoed ONLY in an explicit test runtime; never in production
  @BuiltValueField(wireName: r'code')
  String? get code;

  @BuiltValueField(wireName: r'error')
  String? get error;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'retry_after_seconds')
  int? get retryAfterSeconds;

  ApiDtoErrorsResendVerificationResponseDto._();

  factory ApiDtoErrorsResendVerificationResponseDto([
    void updates(ApiDtoErrorsResendVerificationResponseDtoBuilder b),
  ]) = _$ApiDtoErrorsResendVerificationResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ApiDtoErrorsResendVerificationResponseDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApiDtoErrorsResendVerificationResponseDto> get serializer =>
      _$ApiDtoErrorsResendVerificationResponseDtoSerializer();
}

class _$ApiDtoErrorsResendVerificationResponseDtoSerializer
    implements PrimitiveSerializer<ApiDtoErrorsResendVerificationResponseDto> {
  @override
  final Iterable<Type> types = const [
    ApiDtoErrorsResendVerificationResponseDto,
    _$ApiDtoErrorsResendVerificationResponseDto,
  ];

  @override
  final String wireName = r'ApiDtoErrorsResendVerificationResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApiDtoErrorsResendVerificationResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'success';
    yield serializers.serialize(
      object.success,
      specifiedType: const FullType(bool),
    );
    if (object.challengeId != null) {
      yield r'challengeId';
      yield serializers.serialize(
        object.challengeId,
        specifiedType: const FullType(String),
      );
    }
    if (object.code != null) {
      yield r'code';
      yield serializers.serialize(
        object.code,
        specifiedType: const FullType(String),
      );
    }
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
    if (object.retryAfterSeconds != null) {
      yield r'retry_after_seconds';
      yield serializers.serialize(
        object.retryAfterSeconds,
        specifiedType: const FullType(int),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    ApiDtoErrorsResendVerificationResponseDto object, {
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
    required ApiDtoErrorsResendVerificationResponseDtoBuilder result,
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
        case r'challengeId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.challengeId = valueDes;
          break;
        case r'code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.code = valueDes;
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
        case r'retry_after_seconds':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.retryAfterSeconds = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ApiDtoErrorsResendVerificationResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApiDtoErrorsResendVerificationResponseDtoBuilder();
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
