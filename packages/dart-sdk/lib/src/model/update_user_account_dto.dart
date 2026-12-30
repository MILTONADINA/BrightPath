//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_user_account_dto.g.dart';

/// UpdateUserAccountDto
///
/// Properties:
/// * [fullName] - Full name
/// * [email] - Email address
/// * [phone] - Phone number
/// * [tenantId] - Ignored — tenant enforced from JWT
/// * [roles] - Complete desired role list for the user
/// * [shownRoles] - Roles the screen showed before the edit; only changes from it are written
/// * [organizationId] - Organization whose profile role set is being replaced
@BuiltValue()
abstract class UpdateUserAccountDto
    implements Built<UpdateUserAccountDto, UpdateUserAccountDtoBuilder> {
  /// Full name
  @BuiltValueField(wireName: r'full_name')
  String? get fullName;

  /// Email address
  @BuiltValueField(wireName: r'email')
  String? get email;

  /// Phone number
  @BuiltValueField(wireName: r'phone')
  String? get phone;

  /// Ignored — tenant enforced from JWT
  @BuiltValueField(wireName: r'tenant_id')
  String? get tenantId;

  /// Complete desired role list for the user
  @BuiltValueField(wireName: r'roles')
  BuiltList<String> get roles;

  /// Roles the screen showed before the edit; only changes from it are written
  @BuiltValueField(wireName: r'shown_roles')
  BuiltList<String> get shownRoles;

  /// Organization whose profile role set is being replaced
  @BuiltValueField(wireName: r'organization_id')
  String? get organizationId;

  UpdateUserAccountDto._();

  factory UpdateUserAccountDto([void updates(UpdateUserAccountDtoBuilder b)]) =
      _$UpdateUserAccountDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateUserAccountDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateUserAccountDto> get serializer =>
      _$UpdateUserAccountDtoSerializer();
}

class _$UpdateUserAccountDtoSerializer
    implements PrimitiveSerializer<UpdateUserAccountDto> {
  @override
  final Iterable<Type> types = const [
    UpdateUserAccountDto,
    _$UpdateUserAccountDto
  ];

  @override
  final String wireName = r'UpdateUserAccountDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateUserAccountDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.fullName != null) {
      yield r'full_name';
      yield serializers.serialize(
        object.fullName,
        specifiedType: const FullType(String),
      );
    }
    if (object.email != null) {
      yield r'email';
      yield serializers.serialize(
        object.email,
        specifiedType: const FullType(String),
      );
    }
    if (object.phone != null) {
      yield r'phone';
      yield serializers.serialize(
        object.phone,
        specifiedType: const FullType(String),
      );
    }
    if (object.tenantId != null) {
      yield r'tenant_id';
      yield serializers.serialize(
        object.tenantId,
        specifiedType: const FullType(String),
      );
    }
    yield r'roles';
    yield serializers.serialize(
      object.roles,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'shown_roles';
    yield serializers.serialize(
      object.shownRoles,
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
    UpdateUserAccountDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required UpdateUserAccountDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'full_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.fullName = valueDes;
          break;
        case r'email':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.email = valueDes;
          break;
        case r'phone':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.phone = valueDes;
          break;
        case r'tenant_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.tenantId = valueDes;
          break;
        case r'roles':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.roles.replace(valueDes);
          break;
        case r'shown_roles':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.shownRoles.replace(valueDes);
          break;
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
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
  UpdateUserAccountDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateUserAccountDtoBuilder();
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
