//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'api_dto_errors_generate_verification_response_dto.g.dart';

/// ApiDtoErrorsGenerateVerificationResponseDto
///
/// Properties:
/// * [success]
/// * [challengeId] - Opaque challenge handle
/// * [code] - Echoed ONLY in an explicit test runtime; never in production
/// * [error]
/// * [message]
@BuiltValue()
abstract class ApiDtoErrorsGenerateVerificationResponseDto
    implements
        Built<
          ApiDtoErrorsGenerateVerificationResponseDto,
          ApiDtoErrorsGenerateVerificationResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  /// Opaque challenge handle
  @BuiltValueField(wireName: r'challengeId')
  String get challengeId;

  /// Echoed ONLY in an explicit test runtime; never in production
  @BuiltValueField(wireName: r'code')
  String? get code;

  @BuiltValueField(wireName: r'error')
  String? get error;

  @BuiltValueField(wireName: r'message')
  String? get message;

  ApiDtoErrorsGenerateVerificationResponseDto._();

  factory ApiDtoErrorsGenerateVerificationResponseDto([
    void updates(ApiDtoErrorsGenerateVerificationResponseDtoBuilder b),
  ]) = _$ApiDtoErrorsGenerateVerificationResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ApiDtoErrorsGenerateVerificationResponseDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApiDtoErrorsGenerateVerificationResponseDto>
  get serializer => _$ApiDtoErrorsGenerateVerificationResponseDtoSerializer();
}

class _$ApiDtoErrorsGenerateVerificationResponseDtoSerializer
    implements
        PrimitiveSerializer<ApiDtoErrorsGenerateVerificationResponseDto> {
  @override
  final Iterable<Type> types = const [
    ApiDtoErrorsGenerateVerificationResponseDto,
    _$ApiDtoErrorsGenerateVerificationResponseDto,
  ];

  @override
  final String wireName = r'ApiDtoErrorsGenerateVerificationResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApiDtoErrorsGenerateVerificationResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'success';
    yield serializers.serialize(
      object.success,
      specifiedType: const FullType(bool),
    );
    yield r'challengeId';
    yield serializers.serialize(
      object.challengeId,
      specifiedType: const FullType(String),
    );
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
  }

  @override
  Object serialize(
    Serializers serializers,
    ApiDtoErrorsGenerateVerificationResponseDto object, {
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
    required ApiDtoErrorsGenerateVerificationResponseDtoBuilder result,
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ApiDtoErrorsGenerateVerificationResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApiDtoErrorsGenerateVerificationResponseDtoBuilder();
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
