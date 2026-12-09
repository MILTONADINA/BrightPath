//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'api_dto_errors_success_message_response_dto.g.dart';

/// ApiDtoErrorsSuccessMessageResponseDto
///
/// Properties:
/// * [success] - True when the operation took effect
/// * [message] - Safe, constant outcome text
@BuiltValue()
abstract class ApiDtoErrorsSuccessMessageResponseDto
    implements
        Built<
          ApiDtoErrorsSuccessMessageResponseDto,
          ApiDtoErrorsSuccessMessageResponseDtoBuilder
        > {
  /// True when the operation took effect
  @BuiltValueField(wireName: r'success')
  bool get success;

  /// Safe, constant outcome text
  @BuiltValueField(wireName: r'message')
  String get message;

  ApiDtoErrorsSuccessMessageResponseDto._();

  factory ApiDtoErrorsSuccessMessageResponseDto([
    void updates(ApiDtoErrorsSuccessMessageResponseDtoBuilder b),
  ]) = _$ApiDtoErrorsSuccessMessageResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ApiDtoErrorsSuccessMessageResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApiDtoErrorsSuccessMessageResponseDto> get serializer =>
      _$ApiDtoErrorsSuccessMessageResponseDtoSerializer();
}

class _$ApiDtoErrorsSuccessMessageResponseDtoSerializer
    implements PrimitiveSerializer<ApiDtoErrorsSuccessMessageResponseDto> {
  @override
  final Iterable<Type> types = const [
    ApiDtoErrorsSuccessMessageResponseDto,
    _$ApiDtoErrorsSuccessMessageResponseDto,
  ];

  @override
  final String wireName = r'ApiDtoErrorsSuccessMessageResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApiDtoErrorsSuccessMessageResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'success';
    yield serializers.serialize(
      object.success,
      specifiedType: const FullType(bool),
    );
    yield r'message';
    yield serializers.serialize(
      object.message,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ApiDtoErrorsSuccessMessageResponseDto object, {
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
    required ApiDtoErrorsSuccessMessageResponseDtoBuilder result,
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
  ApiDtoErrorsSuccessMessageResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApiDtoErrorsSuccessMessageResponseDtoBuilder();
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
