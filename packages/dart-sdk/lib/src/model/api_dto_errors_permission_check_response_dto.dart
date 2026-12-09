//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'api_dto_errors_permission_check_response_dto.g.dart';

/// ApiDtoErrorsPermissionCheckResponseDto
///
/// Properties:
/// * [allowed] - Whether the action is permitted
/// * [roles] - Role names the decision was evaluated against
@BuiltValue()
abstract class ApiDtoErrorsPermissionCheckResponseDto
    implements
        Built<
          ApiDtoErrorsPermissionCheckResponseDto,
          ApiDtoErrorsPermissionCheckResponseDtoBuilder
        > {
  /// Whether the action is permitted
  @BuiltValueField(wireName: r'allowed')
  bool get allowed;

  /// Role names the decision was evaluated against
  @BuiltValueField(wireName: r'roles')
  BuiltList<String> get roles;

  ApiDtoErrorsPermissionCheckResponseDto._();

  factory ApiDtoErrorsPermissionCheckResponseDto([
    void updates(ApiDtoErrorsPermissionCheckResponseDtoBuilder b),
  ]) = _$ApiDtoErrorsPermissionCheckResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ApiDtoErrorsPermissionCheckResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApiDtoErrorsPermissionCheckResponseDto> get serializer =>
      _$ApiDtoErrorsPermissionCheckResponseDtoSerializer();
}

class _$ApiDtoErrorsPermissionCheckResponseDtoSerializer
    implements PrimitiveSerializer<ApiDtoErrorsPermissionCheckResponseDto> {
  @override
  final Iterable<Type> types = const [
    ApiDtoErrorsPermissionCheckResponseDto,
    _$ApiDtoErrorsPermissionCheckResponseDto,
  ];

  @override
  final String wireName = r'ApiDtoErrorsPermissionCheckResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApiDtoErrorsPermissionCheckResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'allowed';
    yield serializers.serialize(
      object.allowed,
      specifiedType: const FullType(bool),
    );
    yield r'roles';
    yield serializers.serialize(
      object.roles,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ApiDtoErrorsPermissionCheckResponseDto object, {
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
    required ApiDtoErrorsPermissionCheckResponseDtoBuilder result,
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
        case r'roles':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.roles.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ApiDtoErrorsPermissionCheckResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApiDtoErrorsPermissionCheckResponseDtoBuilder();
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
