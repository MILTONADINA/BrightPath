//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'api_dto_errors_success_response_dto.g.dart';

/// ApiDtoErrorsSuccessResponseDto
///
/// Properties:
/// * [success] - True when the operation took effect
@BuiltValue()
abstract class ApiDtoErrorsSuccessResponseDto
    implements
        Built<
          ApiDtoErrorsSuccessResponseDto,
          ApiDtoErrorsSuccessResponseDtoBuilder
        > {
  /// True when the operation took effect
  @BuiltValueField(wireName: r'success')
  bool get success;

  ApiDtoErrorsSuccessResponseDto._();

  factory ApiDtoErrorsSuccessResponseDto([
    void updates(ApiDtoErrorsSuccessResponseDtoBuilder b),
  ]) = _$ApiDtoErrorsSuccessResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ApiDtoErrorsSuccessResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApiDtoErrorsSuccessResponseDto> get serializer =>
      _$ApiDtoErrorsSuccessResponseDtoSerializer();
}

class _$ApiDtoErrorsSuccessResponseDtoSerializer
    implements PrimitiveSerializer<ApiDtoErrorsSuccessResponseDto> {
  @override
  final Iterable<Type> types = const [
    ApiDtoErrorsSuccessResponseDto,
    _$ApiDtoErrorsSuccessResponseDto,
  ];

  @override
  final String wireName = r'ApiDtoErrorsSuccessResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApiDtoErrorsSuccessResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'success';
    yield serializers.serialize(
      object.success,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ApiDtoErrorsSuccessResponseDto object, {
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
    required ApiDtoErrorsSuccessResponseDtoBuilder result,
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ApiDtoErrorsSuccessResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApiDtoErrorsSuccessResponseDtoBuilder();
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
