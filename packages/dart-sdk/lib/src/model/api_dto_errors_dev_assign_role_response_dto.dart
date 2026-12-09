//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'api_dto_errors_dev_assign_role_response_dto.g.dart';

/// ApiDtoErrorsDevAssignRoleResponseDto
///
/// Properties:
/// * [success] - Always true on a 2xx response
/// * [roles] - Roles the caller now holds
/// * [message] - Safe outcome text
@BuiltValue()
abstract class ApiDtoErrorsDevAssignRoleResponseDto
    implements
        Built<
          ApiDtoErrorsDevAssignRoleResponseDto,
          ApiDtoErrorsDevAssignRoleResponseDtoBuilder
        > {
  /// Always true on a 2xx response
  @BuiltValueField(wireName: r'success')
  bool get success;

  /// Roles the caller now holds
  @BuiltValueField(wireName: r'roles')
  BuiltList<String> get roles;

  /// Safe outcome text
  @BuiltValueField(wireName: r'message')
  String get message;

  ApiDtoErrorsDevAssignRoleResponseDto._();

  factory ApiDtoErrorsDevAssignRoleResponseDto([
    void updates(ApiDtoErrorsDevAssignRoleResponseDtoBuilder b),
  ]) = _$ApiDtoErrorsDevAssignRoleResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ApiDtoErrorsDevAssignRoleResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApiDtoErrorsDevAssignRoleResponseDto> get serializer =>
      _$ApiDtoErrorsDevAssignRoleResponseDtoSerializer();
}

class _$ApiDtoErrorsDevAssignRoleResponseDtoSerializer
    implements PrimitiveSerializer<ApiDtoErrorsDevAssignRoleResponseDto> {
  @override
  final Iterable<Type> types = const [
    ApiDtoErrorsDevAssignRoleResponseDto,
    _$ApiDtoErrorsDevAssignRoleResponseDto,
  ];

  @override
  final String wireName = r'ApiDtoErrorsDevAssignRoleResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApiDtoErrorsDevAssignRoleResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'success';
    yield serializers.serialize(
      object.success,
      specifiedType: const FullType(bool),
    );
    yield r'roles';
    yield serializers.serialize(
      object.roles,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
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
    ApiDtoErrorsDevAssignRoleResponseDto object, {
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
    required ApiDtoErrorsDevAssignRoleResponseDtoBuilder result,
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
  ApiDtoErrorsDevAssignRoleResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApiDtoErrorsDevAssignRoleResponseDtoBuilder();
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
