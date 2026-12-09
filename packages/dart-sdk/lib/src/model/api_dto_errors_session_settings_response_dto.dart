//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/update_session_settings_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'api_dto_errors_session_settings_response_dto.g.dart';

/// ApiDtoErrorsSessionSettingsResponseDto
///
/// Properties:
/// * [success] - Always true on a 2xx response
/// * [settings] - The session settings that were persisted
@BuiltValue()
abstract class ApiDtoErrorsSessionSettingsResponseDto
    implements
        Built<
          ApiDtoErrorsSessionSettingsResponseDto,
          ApiDtoErrorsSessionSettingsResponseDtoBuilder
        > {
  /// Always true on a 2xx response
  @BuiltValueField(wireName: r'success')
  bool get success;

  /// The session settings that were persisted
  @BuiltValueField(wireName: r'settings')
  UpdateSessionSettingsDto get settings;

  ApiDtoErrorsSessionSettingsResponseDto._();

  factory ApiDtoErrorsSessionSettingsResponseDto([
    void updates(ApiDtoErrorsSessionSettingsResponseDtoBuilder b),
  ]) = _$ApiDtoErrorsSessionSettingsResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ApiDtoErrorsSessionSettingsResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApiDtoErrorsSessionSettingsResponseDto> get serializer =>
      _$ApiDtoErrorsSessionSettingsResponseDtoSerializer();
}

class _$ApiDtoErrorsSessionSettingsResponseDtoSerializer
    implements PrimitiveSerializer<ApiDtoErrorsSessionSettingsResponseDto> {
  @override
  final Iterable<Type> types = const [
    ApiDtoErrorsSessionSettingsResponseDto,
    _$ApiDtoErrorsSessionSettingsResponseDto,
  ];

  @override
  final String wireName = r'ApiDtoErrorsSessionSettingsResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApiDtoErrorsSessionSettingsResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'success';
    yield serializers.serialize(
      object.success,
      specifiedType: const FullType(bool),
    );
    yield r'settings';
    yield serializers.serialize(
      object.settings,
      specifiedType: const FullType(UpdateSessionSettingsDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ApiDtoErrorsSessionSettingsResponseDto object, {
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
    required ApiDtoErrorsSessionSettingsResponseDtoBuilder result,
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
        case r'settings':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(UpdateSessionSettingsDto),
                  )
                  as UpdateSessionSettingsDto;
          result.settings.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ApiDtoErrorsSessionSettingsResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApiDtoErrorsSessionSettingsResponseDtoBuilder();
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
