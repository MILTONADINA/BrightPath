//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'api_dto_errors_identity_response_dto.g.dart';

/// ApiDtoErrorsIdentityResponseDto
///
/// Properties:
/// * [id] - user_identity row id
/// * [username] - The caller-visible username
/// * [lastReauthAt] - Last recorded re-authentication, if any
@BuiltValue()
abstract class ApiDtoErrorsIdentityResponseDto
    implements
        Built<
          ApiDtoErrorsIdentityResponseDto,
          ApiDtoErrorsIdentityResponseDtoBuilder
        > {
  /// user_identity row id
  @BuiltValueField(wireName: r'id')
  String get id;

  /// The caller-visible username
  @BuiltValueField(wireName: r'username')
  String get username;

  /// Last recorded re-authentication, if any
  @BuiltValueField(wireName: r'last_reauth_at')
  DateTime? get lastReauthAt;

  ApiDtoErrorsIdentityResponseDto._();

  factory ApiDtoErrorsIdentityResponseDto([
    void updates(ApiDtoErrorsIdentityResponseDtoBuilder b),
  ]) = _$ApiDtoErrorsIdentityResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ApiDtoErrorsIdentityResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApiDtoErrorsIdentityResponseDto> get serializer =>
      _$ApiDtoErrorsIdentityResponseDtoSerializer();
}

class _$ApiDtoErrorsIdentityResponseDtoSerializer
    implements PrimitiveSerializer<ApiDtoErrorsIdentityResponseDto> {
  @override
  final Iterable<Type> types = const [
    ApiDtoErrorsIdentityResponseDto,
    _$ApiDtoErrorsIdentityResponseDto,
  ];

  @override
  final String wireName = r'ApiDtoErrorsIdentityResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApiDtoErrorsIdentityResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'username';
    yield serializers.serialize(
      object.username,
      specifiedType: const FullType(String),
    );
    yield r'last_reauth_at';
    yield object.lastReauthAt == null
        ? null
        : serializers.serialize(
            object.lastReauthAt,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    ApiDtoErrorsIdentityResponseDto object, {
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
    required ApiDtoErrorsIdentityResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'username':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.username = valueDes;
          break;
        case r'last_reauth_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.lastReauthAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ApiDtoErrorsIdentityResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApiDtoErrorsIdentityResponseDtoBuilder();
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
