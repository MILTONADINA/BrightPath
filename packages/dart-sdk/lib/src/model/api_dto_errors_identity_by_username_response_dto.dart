//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'api_dto_errors_identity_by_username_response_dto.g.dart';

/// ApiDtoErrorsIdentityByUsernameResponseDto
///
/// Properties:
/// * [id] - user_identity row id
/// * [userId] - The identity owner (caller)
/// * [username] - The caller-visible username
@BuiltValue()
abstract class ApiDtoErrorsIdentityByUsernameResponseDto
    implements
        Built<
          ApiDtoErrorsIdentityByUsernameResponseDto,
          ApiDtoErrorsIdentityByUsernameResponseDtoBuilder
        > {
  /// user_identity row id
  @BuiltValueField(wireName: r'id')
  String get id;

  /// The identity owner (caller)
  @BuiltValueField(wireName: r'user_id')
  String get userId;

  /// The caller-visible username
  @BuiltValueField(wireName: r'username')
  String get username;

  ApiDtoErrorsIdentityByUsernameResponseDto._();

  factory ApiDtoErrorsIdentityByUsernameResponseDto([
    void updates(ApiDtoErrorsIdentityByUsernameResponseDtoBuilder b),
  ]) = _$ApiDtoErrorsIdentityByUsernameResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ApiDtoErrorsIdentityByUsernameResponseDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApiDtoErrorsIdentityByUsernameResponseDto> get serializer =>
      _$ApiDtoErrorsIdentityByUsernameResponseDtoSerializer();
}

class _$ApiDtoErrorsIdentityByUsernameResponseDtoSerializer
    implements PrimitiveSerializer<ApiDtoErrorsIdentityByUsernameResponseDto> {
  @override
  final Iterable<Type> types = const [
    ApiDtoErrorsIdentityByUsernameResponseDto,
    _$ApiDtoErrorsIdentityByUsernameResponseDto,
  ];

  @override
  final String wireName = r'ApiDtoErrorsIdentityByUsernameResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApiDtoErrorsIdentityByUsernameResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'user_id';
    yield serializers.serialize(
      object.userId,
      specifiedType: const FullType(String),
    );
    yield r'username';
    yield serializers.serialize(
      object.username,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ApiDtoErrorsIdentityByUsernameResponseDto object, {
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
    required ApiDtoErrorsIdentityByUsernameResponseDtoBuilder result,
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
        case r'user_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.userId = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ApiDtoErrorsIdentityByUsernameResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApiDtoErrorsIdentityByUsernameResponseDtoBuilder();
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
