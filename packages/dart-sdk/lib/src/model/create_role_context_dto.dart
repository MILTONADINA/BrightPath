//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_role_context_dto.g.dart';

/// CreateRoleContextDto
///
/// Properties:
/// * [userId] - User ID
/// * [role] - Role name
/// * [tenantId] - Tenant ID
/// * [organizationId] - Destination organization for the role grant
/// * [department] - Department context
/// * [title] - Title context
@BuiltValue()
abstract class CreateRoleContextDto
    implements Built<CreateRoleContextDto, CreateRoleContextDtoBuilder> {
  /// User ID
  @BuiltValueField(wireName: r'user_id')
  String get userId;

  /// Role name
  @BuiltValueField(wireName: r'role')
  String get role;

  /// Tenant ID
  @BuiltValueField(wireName: r'tenant_id')
  String? get tenantId;

  /// Destination organization for the role grant
  @BuiltValueField(wireName: r'organization_id')
  String? get organizationId;

  /// Department context
  @BuiltValueField(wireName: r'department')
  String? get department;

  /// Title context
  @BuiltValueField(wireName: r'title')
  String? get title;

  CreateRoleContextDto._();

  factory CreateRoleContextDto([void updates(CreateRoleContextDtoBuilder b)]) =
      _$CreateRoleContextDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateRoleContextDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateRoleContextDto> get serializer =>
      _$CreateRoleContextDtoSerializer();
}

class _$CreateRoleContextDtoSerializer
    implements PrimitiveSerializer<CreateRoleContextDto> {
  @override
  final Iterable<Type> types = const [
    CreateRoleContextDto,
    _$CreateRoleContextDto,
  ];

  @override
  final String wireName = r'CreateRoleContextDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateRoleContextDto object, {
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
    if (object.department != null) {
      yield r'department';
      yield serializers.serialize(
        object.department,
        specifiedType: const FullType(String),
      );
    }
    if (object.title != null) {
      yield r'title';
      yield serializers.serialize(
        object.title,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateRoleContextDto object, {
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
    required CreateRoleContextDtoBuilder result,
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
        case r'department':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.department = valueDes;
          break;
        case r'title':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.title = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateRoleContextDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateRoleContextDtoBuilder();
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
