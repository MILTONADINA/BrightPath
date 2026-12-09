//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'auth_ceremonies_o_auth_start_dto.g.dart';

/// AuthCeremoniesOAuthStartDto
///
/// Properties:
/// * [provider]
@BuiltValue()
abstract class AuthCeremoniesOAuthStartDto
    implements
        Built<AuthCeremoniesOAuthStartDto, AuthCeremoniesOAuthStartDtoBuilder> {
  @BuiltValueField(wireName: r'provider')
  AuthCeremoniesOAuthStartDtoProviderEnum get provider;
  // enum providerEnum {  oidc,  };

  AuthCeremoniesOAuthStartDto._();

  factory AuthCeremoniesOAuthStartDto([
    void updates(AuthCeremoniesOAuthStartDtoBuilder b),
  ]) = _$AuthCeremoniesOAuthStartDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AuthCeremoniesOAuthStartDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AuthCeremoniesOAuthStartDto> get serializer =>
      _$AuthCeremoniesOAuthStartDtoSerializer();
}

class _$AuthCeremoniesOAuthStartDtoSerializer
    implements PrimitiveSerializer<AuthCeremoniesOAuthStartDto> {
  @override
  final Iterable<Type> types = const [
    AuthCeremoniesOAuthStartDto,
    _$AuthCeremoniesOAuthStartDto,
  ];

  @override
  final String wireName = r'AuthCeremoniesOAuthStartDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AuthCeremoniesOAuthStartDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'provider';
    yield serializers.serialize(
      object.provider,
      specifiedType: const FullType(AuthCeremoniesOAuthStartDtoProviderEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AuthCeremoniesOAuthStartDto object, {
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
    required AuthCeremoniesOAuthStartDtoBuilder result,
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
                      AuthCeremoniesOAuthStartDtoProviderEnum,
                    ),
                  )
                  as AuthCeremoniesOAuthStartDtoProviderEnum;
          result.provider = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AuthCeremoniesOAuthStartDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AuthCeremoniesOAuthStartDtoBuilder();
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

class AuthCeremoniesOAuthStartDtoProviderEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'oidc')
  static const AuthCeremoniesOAuthStartDtoProviderEnum oidc =
      _$authCeremoniesOAuthStartDtoProviderEnum_oidc;

  static Serializer<AuthCeremoniesOAuthStartDtoProviderEnum> get serializer =>
      _$authCeremoniesOAuthStartDtoProviderEnumSerializer;

  const AuthCeremoniesOAuthStartDtoProviderEnum._(String name) : super(name);

  static BuiltSet<AuthCeremoniesOAuthStartDtoProviderEnum> get values =>
      _$authCeremoniesOAuthStartDtoProviderEnumValues;
  static AuthCeremoniesOAuthStartDtoProviderEnum valueOf(String name) =>
      _$authCeremoniesOAuthStartDtoProviderEnumValueOf(name);
}
