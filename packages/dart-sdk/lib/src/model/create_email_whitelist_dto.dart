//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_email_whitelist_dto.g.dart';

/// CreateEmailWhitelistDto
///
/// Properties:
/// * [email] - Email address to pre-approve
/// * [userType] - User type (staff, student, ...)
/// * [firstName] - First name
/// * [lastName] - Last name
/// * [expiresAt] - Optional expiry timestamp
@BuiltValue()
abstract class CreateEmailWhitelistDto
    implements Built<CreateEmailWhitelistDto, CreateEmailWhitelistDtoBuilder> {
  /// Email address to pre-approve
  @BuiltValueField(wireName: r'email')
  String get email;

  /// User type (staff, student, ...)
  @BuiltValueField(wireName: r'user_type')
  String? get userType;

  /// First name
  @BuiltValueField(wireName: r'first_name')
  String? get firstName;

  /// Last name
  @BuiltValueField(wireName: r'last_name')
  String? get lastName;

  /// Optional expiry timestamp
  @BuiltValueField(wireName: r'expires_at')
  String? get expiresAt;

  CreateEmailWhitelistDto._();

  factory CreateEmailWhitelistDto([
    void updates(CreateEmailWhitelistDtoBuilder b),
  ]) = _$CreateEmailWhitelistDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateEmailWhitelistDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateEmailWhitelistDto> get serializer =>
      _$CreateEmailWhitelistDtoSerializer();
}

class _$CreateEmailWhitelistDtoSerializer
    implements PrimitiveSerializer<CreateEmailWhitelistDto> {
  @override
  final Iterable<Type> types = const [
    CreateEmailWhitelistDto,
    _$CreateEmailWhitelistDto,
  ];

  @override
  final String wireName = r'CreateEmailWhitelistDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateEmailWhitelistDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'email';
    yield serializers.serialize(
      object.email,
      specifiedType: const FullType(String),
    );
    if (object.userType != null) {
      yield r'user_type';
      yield serializers.serialize(
        object.userType,
        specifiedType: const FullType(String),
      );
    }
    if (object.firstName != null) {
      yield r'first_name';
      yield serializers.serialize(
        object.firstName,
        specifiedType: const FullType(String),
      );
    }
    if (object.lastName != null) {
      yield r'last_name';
      yield serializers.serialize(
        object.lastName,
        specifiedType: const FullType(String),
      );
    }
    if (object.expiresAt != null) {
      yield r'expires_at';
      yield serializers.serialize(
        object.expiresAt,
        specifiedType: const FullType.nullable(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateEmailWhitelistDto object, {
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
    required CreateEmailWhitelistDtoBuilder result,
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
        case r'user_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.userType = valueDes;
          break;
        case r'first_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.firstName = valueDes;
          break;
        case r'last_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.lastName = valueDes;
          break;
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.expiresAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateEmailWhitelistDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateEmailWhitelistDtoBuilder();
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
