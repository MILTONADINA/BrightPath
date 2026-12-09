//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'auth_ceremonies_link_identity_dto.g.dart';

/// AuthCeremoniesLinkIdentityDto
///
/// Properties:
/// * [provider] - Profile-approved provider kind
/// * [proof] - Fresh single-use provider proof
/// * [intentId]
@BuiltValue()
abstract class AuthCeremoniesLinkIdentityDto
    implements
        Built<
          AuthCeremoniesLinkIdentityDto,
          AuthCeremoniesLinkIdentityDtoBuilder
        > {
  /// Profile-approved provider kind
  @BuiltValueField(wireName: r'provider')
  AuthCeremoniesLinkIdentityDtoProviderEnum get provider;
  // enum providerEnum {  oidc,  };

  /// Fresh single-use provider proof
  @BuiltValueField(wireName: r'proof')
  String get proof;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  AuthCeremoniesLinkIdentityDto._();

  factory AuthCeremoniesLinkIdentityDto([
    void updates(AuthCeremoniesLinkIdentityDtoBuilder b),
  ]) = _$AuthCeremoniesLinkIdentityDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AuthCeremoniesLinkIdentityDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AuthCeremoniesLinkIdentityDto> get serializer =>
      _$AuthCeremoniesLinkIdentityDtoSerializer();
}

class _$AuthCeremoniesLinkIdentityDtoSerializer
    implements PrimitiveSerializer<AuthCeremoniesLinkIdentityDto> {
  @override
  final Iterable<Type> types = const [
    AuthCeremoniesLinkIdentityDto,
    _$AuthCeremoniesLinkIdentityDto,
  ];

  @override
  final String wireName = r'AuthCeremoniesLinkIdentityDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AuthCeremoniesLinkIdentityDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'provider';
    yield serializers.serialize(
      object.provider,
      specifiedType: const FullType(AuthCeremoniesLinkIdentityDtoProviderEnum),
    );
    yield r'proof';
    yield serializers.serialize(
      object.proof,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AuthCeremoniesLinkIdentityDto object, {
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
    required AuthCeremoniesLinkIdentityDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'provider':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AuthCeremoniesLinkIdentityDtoProviderEnum,
                    ),
                  )
                  as AuthCeremoniesLinkIdentityDtoProviderEnum;
          result.provider = valueDes;
          break;
        case r'proof':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.proof = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AuthCeremoniesLinkIdentityDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AuthCeremoniesLinkIdentityDtoBuilder();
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

class AuthCeremoniesLinkIdentityDtoProviderEnum extends EnumClass {
  /// Profile-approved provider kind
  @BuiltValueEnumConst(wireName: r'oidc')
  static const AuthCeremoniesLinkIdentityDtoProviderEnum oidc =
      _$authCeremoniesLinkIdentityDtoProviderEnum_oidc;

  static Serializer<AuthCeremoniesLinkIdentityDtoProviderEnum> get serializer =>
      _$authCeremoniesLinkIdentityDtoProviderEnumSerializer;

  const AuthCeremoniesLinkIdentityDtoProviderEnum._(String name) : super(name);

  static BuiltSet<AuthCeremoniesLinkIdentityDtoProviderEnum> get values =>
      _$authCeremoniesLinkIdentityDtoProviderEnumValues;
  static AuthCeremoniesLinkIdentityDtoProviderEnum valueOf(String name) =>
      _$authCeremoniesLinkIdentityDtoProviderEnumValueOf(name);
}
