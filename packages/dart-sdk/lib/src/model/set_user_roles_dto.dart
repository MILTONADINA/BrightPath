//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'set_user_roles_dto.g.dart';

/// SetUserRolesDto
///
/// Properties:
/// * [roles] - Complete desired role list for the user
/// * [organizationId] - Organization whose complete role set is being replaced
@BuiltValue()
abstract class SetUserRolesDto
    implements Built<SetUserRolesDto, SetUserRolesDtoBuilder> {
  /// Complete desired role list for the user
  @BuiltValueField(wireName: r'roles')
  BuiltList<String> get roles;

  /// Organization whose complete role set is being replaced
  @BuiltValueField(wireName: r'organization_id')
  String? get organizationId;

  SetUserRolesDto._();

  factory SetUserRolesDto([void updates(SetUserRolesDtoBuilder b)]) =
      _$SetUserRolesDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SetUserRolesDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SetUserRolesDto> get serializer =>
      _$SetUserRolesDtoSerializer();
}

class _$SetUserRolesDtoSerializer
    implements PrimitiveSerializer<SetUserRolesDto> {
  @override
  final Iterable<Type> types = const [SetUserRolesDto, _$SetUserRolesDto];

  @override
  final String wireName = r'SetUserRolesDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SetUserRolesDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'roles';
    yield serializers.serialize(
      object.roles,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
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
    SetUserRolesDto object, {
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
    required SetUserRolesDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
  SetUserRolesDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SetUserRolesDtoBuilder();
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
