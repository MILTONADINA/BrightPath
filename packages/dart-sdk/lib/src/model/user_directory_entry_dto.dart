//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'user_directory_entry_dto.g.dart';

/// UserDirectoryEntryDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [organizationId]
/// * [fullName]
/// * [email]
/// * [gender]
/// * [avatarUrl]
/// * [status]
/// * [onboardingComplete]
/// * [emailVerified]
/// * [mustChangePassword]
/// * [archivedAt]
/// * [createdAt]
/// * [updatedAt]
@BuiltValue()
abstract class UserDirectoryEntryDto
    implements Built<UserDirectoryEntryDto, UserDirectoryEntryDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String? get organizationId;

  @BuiltValueField(wireName: r'full_name')
  String? get fullName;

  @BuiltValueField(wireName: r'email')
  String? get email;

  @BuiltValueField(wireName: r'gender')
  String? get gender;

  @BuiltValueField(wireName: r'avatar_url')
  String? get avatarUrl;

  @BuiltValueField(wireName: r'status')
  String? get status;

  @BuiltValueField(wireName: r'onboarding_complete')
  bool? get onboardingComplete;

  @BuiltValueField(wireName: r'email_verified')
  bool? get emailVerified;

  @BuiltValueField(wireName: r'must_change_password')
  bool? get mustChangePassword;

  @BuiltValueField(wireName: r'archived_at')
  DateTime? get archivedAt;

  @BuiltValueField(wireName: r'created_at')
  DateTime? get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime? get updatedAt;

  UserDirectoryEntryDto._();

  factory UserDirectoryEntryDto([
    void updates(UserDirectoryEntryDtoBuilder b),
  ]) = _$UserDirectoryEntryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UserDirectoryEntryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UserDirectoryEntryDto> get serializer =>
      _$UserDirectoryEntryDtoSerializer();
}

class _$UserDirectoryEntryDtoSerializer
    implements PrimitiveSerializer<UserDirectoryEntryDto> {
  @override
  final Iterable<Type> types = const [
    UserDirectoryEntryDto,
    _$UserDirectoryEntryDto,
  ];

  @override
  final String wireName = r'UserDirectoryEntryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UserDirectoryEntryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield object.organizationId == null
        ? null
        : serializers.serialize(
            object.organizationId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'full_name';
    yield object.fullName == null
        ? null
        : serializers.serialize(
            object.fullName,
            specifiedType: const FullType.nullable(String),
          );
    yield r'email';
    yield object.email == null
        ? null
        : serializers.serialize(
            object.email,
            specifiedType: const FullType.nullable(String),
          );
    yield r'gender';
    yield object.gender == null
        ? null
        : serializers.serialize(
            object.gender,
            specifiedType: const FullType.nullable(String),
          );
    yield r'avatar_url';
    yield object.avatarUrl == null
        ? null
        : serializers.serialize(
            object.avatarUrl,
            specifiedType: const FullType.nullable(String),
          );
    yield r'status';
    yield object.status == null
        ? null
        : serializers.serialize(
            object.status,
            specifiedType: const FullType.nullable(String),
          );
    yield r'onboarding_complete';
    yield object.onboardingComplete == null
        ? null
        : serializers.serialize(
            object.onboardingComplete,
            specifiedType: const FullType.nullable(bool),
          );
    yield r'email_verified';
    yield object.emailVerified == null
        ? null
        : serializers.serialize(
            object.emailVerified,
            specifiedType: const FullType.nullable(bool),
          );
    yield r'must_change_password';
    yield object.mustChangePassword == null
        ? null
        : serializers.serialize(
            object.mustChangePassword,
            specifiedType: const FullType.nullable(bool),
          );
    yield r'archived_at';
    yield object.archivedAt == null
        ? null
        : serializers.serialize(
            object.archivedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'created_at';
    yield object.createdAt == null
        ? null
        : serializers.serialize(
            object.createdAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'updated_at';
    yield object.updatedAt == null
        ? null
        : serializers.serialize(
            object.updatedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    UserDirectoryEntryDto object, {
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
    required UserDirectoryEntryDtoBuilder result,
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
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.organizationId = valueDes;
          break;
        case r'full_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.fullName = valueDes;
          break;
        case r'email':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.email = valueDes;
          break;
        case r'gender':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.gender = valueDes;
          break;
        case r'avatar_url':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.avatarUrl = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.status = valueDes;
          break;
        case r'onboarding_complete':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(bool),
                  )
                  as bool?;
          if (valueDes == null) continue;
          result.onboardingComplete = valueDes;
          break;
        case r'email_verified':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(bool),
                  )
                  as bool?;
          if (valueDes == null) continue;
          result.emailVerified = valueDes;
          break;
        case r'must_change_password':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(bool),
                  )
                  as bool?;
          if (valueDes == null) continue;
          result.mustChangePassword = valueDes;
          break;
        case r'archived_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.archivedAt = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.createdAt = valueDes;
          break;
        case r'updated_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.updatedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UserDirectoryEntryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UserDirectoryEntryDtoBuilder();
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
