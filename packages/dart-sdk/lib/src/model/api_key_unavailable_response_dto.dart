//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/api_key_enforcement_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'api_key_unavailable_response_dto.g.dart';

/// ApiKeyUnavailableResponseDto
///
/// Properties:
/// * [code]
/// * [message]
/// * [enforcement]
@BuiltValue()
abstract class ApiKeyUnavailableResponseDto
    implements
        Built<
          ApiKeyUnavailableResponseDto,
          ApiKeyUnavailableResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'code')
  String get code;

  @BuiltValueField(wireName: r'message')
  String get message;

  @BuiltValueField(wireName: r'enforcement')
  ApiKeyEnforcementDto get enforcement;

  ApiKeyUnavailableResponseDto._();

  factory ApiKeyUnavailableResponseDto([
    void updates(ApiKeyUnavailableResponseDtoBuilder b),
  ]) = _$ApiKeyUnavailableResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ApiKeyUnavailableResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApiKeyUnavailableResponseDto> get serializer =>
      _$ApiKeyUnavailableResponseDtoSerializer();
}

class _$ApiKeyUnavailableResponseDtoSerializer
    implements PrimitiveSerializer<ApiKeyUnavailableResponseDto> {
  @override
  final Iterable<Type> types = const [
    ApiKeyUnavailableResponseDto,
    _$ApiKeyUnavailableResponseDto,
  ];

  @override
  final String wireName = r'ApiKeyUnavailableResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApiKeyUnavailableResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'code';
    yield serializers.serialize(
      object.code,
      specifiedType: const FullType(String),
    );
    yield r'message';
    yield serializers.serialize(
      object.message,
      specifiedType: const FullType(String),
    );
    yield r'enforcement';
    yield serializers.serialize(
      object.enforcement,
      specifiedType: const FullType(ApiKeyEnforcementDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ApiKeyUnavailableResponseDto object, {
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
    required ApiKeyUnavailableResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.code = valueDes;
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
        case r'enforcement':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(ApiKeyEnforcementDto),
                  )
                  as ApiKeyEnforcementDto;
          result.enforcement.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ApiKeyUnavailableResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApiKeyUnavailableResponseDtoBuilder();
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
