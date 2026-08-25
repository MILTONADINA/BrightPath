//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_invitation_dto.g.dart';

/// CreateInvitationDto
///
/// Properties:
/// * [email] - Email address that receives the secure account-setup invitation link.
/// * [role] - Governance identity role to assign to the invited user
/// * [username] - Username to pre-assign
/// * [displayName] - Display name for the user
/// * [phone] - Phone number
/// * [expiresInHours] - Hours until invitation expires
@BuiltValue()
abstract class CreateInvitationDto
    implements Built<CreateInvitationDto, CreateInvitationDtoBuilder> {
  /// Email address that receives the secure account-setup invitation link.
  @BuiltValueField(wireName: r'email')
  String get email;

  /// Governance identity role to assign to the invited user
  @BuiltValueField(wireName: r'role')
  CreateInvitationDtoRoleEnum get role;
  // enum roleEnum {  owner,  school_owner,  org_admin,  };

  /// Username to pre-assign
  @BuiltValueField(wireName: r'username')
  String? get username;

  /// Display name for the user
  @BuiltValueField(wireName: r'display_name')
  String? get displayName;

  /// Phone number
  @BuiltValueField(wireName: r'phone')
  String? get phone;

  /// Hours until invitation expires
  @BuiltValueField(wireName: r'expires_in_hours')
  num? get expiresInHours;

  CreateInvitationDto._();

  factory CreateInvitationDto([void updates(CreateInvitationDtoBuilder b)]) =
      _$CreateInvitationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateInvitationDtoBuilder b) =>
      b..expiresInHours = 168;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateInvitationDto> get serializer =>
      _$CreateInvitationDtoSerializer();
}

class _$CreateInvitationDtoSerializer
    implements PrimitiveSerializer<CreateInvitationDto> {
  @override
  final Iterable<Type> types = const [
    CreateInvitationDto,
    _$CreateInvitationDto,
  ];

  @override
  final String wireName = r'CreateInvitationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateInvitationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'email';
    yield serializers.serialize(
      object.email,
      specifiedType: const FullType(String),
    );
    yield r'role';
    yield serializers.serialize(
      object.role,
      specifiedType: const FullType(CreateInvitationDtoRoleEnum),
    );
    if (object.username != null) {
      yield r'username';
      yield serializers.serialize(
        object.username,
        specifiedType: const FullType(String),
      );
    }
    if (object.displayName != null) {
      yield r'display_name';
      yield serializers.serialize(
        object.displayName,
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
    if (object.expiresInHours != null) {
      yield r'expires_in_hours';
      yield serializers.serialize(
        object.expiresInHours,
        specifiedType: const FullType(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateInvitationDto object, {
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
    required CreateInvitationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'email':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.email = valueDes;
          break;
        case r'role':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(CreateInvitationDtoRoleEnum),
                  )
                  as CreateInvitationDtoRoleEnum;
          result.role = valueDes;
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
        case r'display_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.displayName = valueDes;
          break;
        case r'phone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.phone = valueDes;
          break;
        case r'expires_in_hours':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expiresInHours = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateInvitationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateInvitationDtoBuilder();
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

class CreateInvitationDtoRoleEnum extends EnumClass {
  /// Governance identity role to assign to the invited user
  @BuiltValueEnumConst(wireName: r'owner')
  static const CreateInvitationDtoRoleEnum owner =
      _$createInvitationDtoRoleEnum_owner;

  /// Governance identity role to assign to the invited user
  @BuiltValueEnumConst(wireName: r'school_owner')
  static const CreateInvitationDtoRoleEnum schoolOwner =
      _$createInvitationDtoRoleEnum_schoolOwner;

  /// Governance identity role to assign to the invited user
  @BuiltValueEnumConst(wireName: r'org_admin')
  static const CreateInvitationDtoRoleEnum orgAdmin =
      _$createInvitationDtoRoleEnum_orgAdmin;

  static Serializer<CreateInvitationDtoRoleEnum> get serializer =>
      _$createInvitationDtoRoleEnumSerializer;

  const CreateInvitationDtoRoleEnum._(String name) : super(name);

  static BuiltSet<CreateInvitationDtoRoleEnum> get values =>
      _$createInvitationDtoRoleEnumValues;
  static CreateInvitationDtoRoleEnum valueOf(String name) =>
      _$createInvitationDtoRoleEnumValueOf(name);
}
