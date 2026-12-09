//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'api_dto_errors_role_permission_check_response_dto.g.dart';

/// ApiDtoErrorsRolePermissionCheckResponseDto
///
/// Properties:
/// * [allowed] - Whether the target user holds the permission
/// * [reason] - Constant denial reason; absent when allowed
@BuiltValue()
abstract class ApiDtoErrorsRolePermissionCheckResponseDto
    implements
        Built<
          ApiDtoErrorsRolePermissionCheckResponseDto,
          ApiDtoErrorsRolePermissionCheckResponseDtoBuilder
        > {
  /// Whether the target user holds the permission
  @BuiltValueField(wireName: r'allowed')
  bool get allowed;

  /// Constant denial reason; absent when allowed
  @BuiltValueField(wireName: r'reason')
  String? get reason;

  ApiDtoErrorsRolePermissionCheckResponseDto._();

  factory ApiDtoErrorsRolePermissionCheckResponseDto([
    void updates(ApiDtoErrorsRolePermissionCheckResponseDtoBuilder b),
  ]) = _$ApiDtoErrorsRolePermissionCheckResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ApiDtoErrorsRolePermissionCheckResponseDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApiDtoErrorsRolePermissionCheckResponseDto>
  get serializer => _$ApiDtoErrorsRolePermissionCheckResponseDtoSerializer();
}

class _$ApiDtoErrorsRolePermissionCheckResponseDtoSerializer
    implements PrimitiveSerializer<ApiDtoErrorsRolePermissionCheckResponseDto> {
  @override
  final Iterable<Type> types = const [
    ApiDtoErrorsRolePermissionCheckResponseDto,
    _$ApiDtoErrorsRolePermissionCheckResponseDto,
  ];

  @override
  final String wireName = r'ApiDtoErrorsRolePermissionCheckResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApiDtoErrorsRolePermissionCheckResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'allowed';
    yield serializers.serialize(
      object.allowed,
      specifiedType: const FullType(bool),
    );
    if (object.reason != null) {
      yield r'reason';
      yield serializers.serialize(
        object.reason,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    ApiDtoErrorsRolePermissionCheckResponseDto object, {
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
    required ApiDtoErrorsRolePermissionCheckResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'allowed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.allowed = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ApiDtoErrorsRolePermissionCheckResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApiDtoErrorsRolePermissionCheckResponseDtoBuilder();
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
