//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'dev_assign_role_dto.g.dart';

/// DevAssignRoleDto
///
/// Properties:
/// * [role] - Role to assign (defaults to admin)
@BuiltValue()
abstract class DevAssignRoleDto
    implements Built<DevAssignRoleDto, DevAssignRoleDtoBuilder> {
  /// Role to assign (defaults to admin)
  @BuiltValueField(wireName: r'role')
  String? get role;

  DevAssignRoleDto._();

  factory DevAssignRoleDto([void updates(DevAssignRoleDtoBuilder b)]) =
      _$DevAssignRoleDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DevAssignRoleDtoBuilder b) => b..role = 'admin';

  @BuiltValueSerializer(custom: true)
  static Serializer<DevAssignRoleDto> get serializer =>
      _$DevAssignRoleDtoSerializer();
}

class _$DevAssignRoleDtoSerializer
    implements PrimitiveSerializer<DevAssignRoleDto> {
  @override
  final Iterable<Type> types = const [DevAssignRoleDto, _$DevAssignRoleDto];

  @override
  final String wireName = r'DevAssignRoleDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DevAssignRoleDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.role != null) {
      yield r'role';
      yield serializers.serialize(
        object.role,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    DevAssignRoleDto object, {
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
    required DevAssignRoleDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'role':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.role = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DevAssignRoleDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DevAssignRoleDtoBuilder();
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
