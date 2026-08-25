//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'assign_user_role_dto.g.dart';

/// AssignUserRoleDto
///
/// Properties:
/// * [userId] - Target user (profile) id
/// * [role] - Role key to assign
/// * [tenantId] - Ignored — tenant derived from JWT
/// * [organizationId] - Destination organization for the role grant
@BuiltValue()
abstract class AssignUserRoleDto
    implements Built<AssignUserRoleDto, AssignUserRoleDtoBuilder> {
  /// Target user (profile) id
  @BuiltValueField(wireName: r'user_id')
  String get userId;

  /// Role key to assign
  @BuiltValueField(wireName: r'role')
  String get role;

  /// Ignored — tenant derived from JWT
  @BuiltValueField(wireName: r'tenant_id')
  String? get tenantId;

  /// Destination organization for the role grant
  @BuiltValueField(wireName: r'organization_id')
  String? get organizationId;

  AssignUserRoleDto._();

  factory AssignUserRoleDto([void updates(AssignUserRoleDtoBuilder b)]) =
      _$AssignUserRoleDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssignUserRoleDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssignUserRoleDto> get serializer =>
      _$AssignUserRoleDtoSerializer();
}

class _$AssignUserRoleDtoSerializer
    implements PrimitiveSerializer<AssignUserRoleDto> {
  @override
  final Iterable<Type> types = const [AssignUserRoleDto, _$AssignUserRoleDto];

  @override
  final String wireName = r'AssignUserRoleDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssignUserRoleDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'user_id';
    yield serializers.serialize(
      object.userId,
      specifiedType: const FullType(String),
    );
    yield r'role';
    yield serializers.serialize(
      object.role,
      specifiedType: const FullType(String),
    );
    if (object.tenantId != null) {
      yield r'tenant_id';
      yield serializers.serialize(
        object.tenantId,
        specifiedType: const FullType(String),
      );
    }
    if (object.organizationId != null) {
      yield r'organization_id';
      yield serializers.serialize(
        object.organizationId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AssignUserRoleDto object, {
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
    required AssignUserRoleDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'user_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.userId = valueDes;
          break;
        case r'role':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.role = valueDes;
          break;
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssignUserRoleDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssignUserRoleDtoBuilder();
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
