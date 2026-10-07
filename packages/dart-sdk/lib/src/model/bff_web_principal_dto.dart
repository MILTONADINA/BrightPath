//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'bff_web_principal_dto.g.dart';

/// BffWebPrincipalDto
///
/// Properties:
/// * [userId]
/// * [email]
/// * [tenantId]
/// * [scope]
/// * [mustChangePassword] - Forced password change is pending
/// * [emailConfirmedAt] - Instant the identity provider confirmed the account's email, read from its account row; null while unconfirmed
@BuiltValue()
abstract class BffWebPrincipalDto
    implements Built<BffWebPrincipalDto, BffWebPrincipalDtoBuilder> {
  @BuiltValueField(wireName: r'userId')
  String get userId;

  @BuiltValueField(wireName: r'email')
  String? get email;

  @BuiltValueField(wireName: r'tenantId')
  String? get tenantId;

  @BuiltValueField(wireName: r'scope')
  BffWebPrincipalDtoScopeEnum get scope;
  // enum scopeEnum {  identity,  tenant,  };

  /// Forced password change is pending
  @BuiltValueField(wireName: r'mustChangePassword')
  bool get mustChangePassword;

  /// Instant the identity provider confirmed the account's email, read from its account row; null while unconfirmed
  @BuiltValueField(wireName: r'emailConfirmedAt')
  DateTime? get emailConfirmedAt;

  BffWebPrincipalDto._();

  factory BffWebPrincipalDto([void updates(BffWebPrincipalDtoBuilder b)]) =
      _$BffWebPrincipalDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BffWebPrincipalDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BffWebPrincipalDto> get serializer =>
      _$BffWebPrincipalDtoSerializer();
}

class _$BffWebPrincipalDtoSerializer
    implements PrimitiveSerializer<BffWebPrincipalDto> {
  @override
  final Iterable<Type> types = const [BffWebPrincipalDto, _$BffWebPrincipalDto];

  @override
  final String wireName = r'BffWebPrincipalDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BffWebPrincipalDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'userId';
    yield serializers.serialize(
      object.userId,
      specifiedType: const FullType(String),
    );
    yield r'email';
    yield object.email == null
        ? null
        : serializers.serialize(
            object.email,
            specifiedType: const FullType.nullable(String),
          );
    yield r'tenantId';
    yield object.tenantId == null
        ? null
        : serializers.serialize(
            object.tenantId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'scope';
    yield serializers.serialize(
      object.scope,
      specifiedType: const FullType(BffWebPrincipalDtoScopeEnum),
    );
    yield r'mustChangePassword';
    yield serializers.serialize(
      object.mustChangePassword,
      specifiedType: const FullType(bool),
    );
    yield r'emailConfirmedAt';
    yield object.emailConfirmedAt == null
        ? null
        : serializers.serialize(
            object.emailConfirmedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    BffWebPrincipalDto object, {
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
    required BffWebPrincipalDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'userId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.userId = valueDes;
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
        case r'tenantId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.tenantId = valueDes;
          break;
        case r'scope':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BffWebPrincipalDtoScopeEnum),
                  )
                  as BffWebPrincipalDtoScopeEnum;
          result.scope = valueDes;
          break;
        case r'mustChangePassword':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.mustChangePassword = valueDes;
          break;
        case r'emailConfirmedAt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.emailConfirmedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BffWebPrincipalDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BffWebPrincipalDtoBuilder();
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

class BffWebPrincipalDtoScopeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'identity')
  static const BffWebPrincipalDtoScopeEnum identity =
      _$bffWebPrincipalDtoScopeEnum_identity;
  @BuiltValueEnumConst(wireName: r'tenant')
  static const BffWebPrincipalDtoScopeEnum tenant =
      _$bffWebPrincipalDtoScopeEnum_tenant;

  static Serializer<BffWebPrincipalDtoScopeEnum> get serializer =>
      _$bffWebPrincipalDtoScopeEnumSerializer;

  const BffWebPrincipalDtoScopeEnum._(String name) : super(name);

  static BuiltSet<BffWebPrincipalDtoScopeEnum> get values =>
      _$bffWebPrincipalDtoScopeEnumValues;
  static BffWebPrincipalDtoScopeEnum valueOf(String name) =>
      _$bffWebPrincipalDtoScopeEnumValueOf(name);
}
