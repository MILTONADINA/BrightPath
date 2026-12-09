//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'auth_ceremonies_mfa_factor_dto.g.dart';

/// AuthCeremoniesMfaFactorDto
///
/// Properties:
/// * [factorId]
/// * [friendlyName]
/// * [verified]
@BuiltValue()
abstract class AuthCeremoniesMfaFactorDto
    implements
        Built<AuthCeremoniesMfaFactorDto, AuthCeremoniesMfaFactorDtoBuilder> {
  @BuiltValueField(wireName: r'factor_id')
  String get factorId;

  @BuiltValueField(wireName: r'friendly_name')
  String? get friendlyName;

  @BuiltValueField(wireName: r'verified')
  bool get verified;

  AuthCeremoniesMfaFactorDto._();

  factory AuthCeremoniesMfaFactorDto([
    void updates(AuthCeremoniesMfaFactorDtoBuilder b),
  ]) = _$AuthCeremoniesMfaFactorDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AuthCeremoniesMfaFactorDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AuthCeremoniesMfaFactorDto> get serializer =>
      _$AuthCeremoniesMfaFactorDtoSerializer();
}

class _$AuthCeremoniesMfaFactorDtoSerializer
    implements PrimitiveSerializer<AuthCeremoniesMfaFactorDto> {
  @override
  final Iterable<Type> types = const [
    AuthCeremoniesMfaFactorDto,
    _$AuthCeremoniesMfaFactorDto,
  ];

  @override
  final String wireName = r'AuthCeremoniesMfaFactorDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AuthCeremoniesMfaFactorDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'factor_id';
    yield serializers.serialize(
      object.factorId,
      specifiedType: const FullType(String),
    );
    yield r'friendly_name';
    yield object.friendlyName == null
        ? null
        : serializers.serialize(
            object.friendlyName,
            specifiedType: const FullType.nullable(String),
          );
    yield r'verified';
    yield serializers.serialize(
      object.verified,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AuthCeremoniesMfaFactorDto object, {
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
    required AuthCeremoniesMfaFactorDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'factor_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.factorId = valueDes;
          break;
        case r'friendly_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.friendlyName = valueDes;
          break;
        case r'verified':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.verified = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AuthCeremoniesMfaFactorDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AuthCeremoniesMfaFactorDtoBuilder();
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
