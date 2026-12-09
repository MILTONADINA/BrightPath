//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'auth_ceremonies_mfa_challenge_dto.g.dart';

/// AuthCeremoniesMfaChallengeDto
///
/// Properties:
/// * [factorId]
/// * [code]
/// * [intentId]
@BuiltValue()
abstract class AuthCeremoniesMfaChallengeDto
    implements
        Built<
          AuthCeremoniesMfaChallengeDto,
          AuthCeremoniesMfaChallengeDtoBuilder
        > {
  @BuiltValueField(wireName: r'factor_id')
  String get factorId;

  @BuiltValueField(wireName: r'code')
  String get code;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  AuthCeremoniesMfaChallengeDto._();

  factory AuthCeremoniesMfaChallengeDto([
    void updates(AuthCeremoniesMfaChallengeDtoBuilder b),
  ]) = _$AuthCeremoniesMfaChallengeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AuthCeremoniesMfaChallengeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AuthCeremoniesMfaChallengeDto> get serializer =>
      _$AuthCeremoniesMfaChallengeDtoSerializer();
}

class _$AuthCeremoniesMfaChallengeDtoSerializer
    implements PrimitiveSerializer<AuthCeremoniesMfaChallengeDto> {
  @override
  final Iterable<Type> types = const [
    AuthCeremoniesMfaChallengeDto,
    _$AuthCeremoniesMfaChallengeDto,
  ];

  @override
  final String wireName = r'AuthCeremoniesMfaChallengeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AuthCeremoniesMfaChallengeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'factor_id';
    yield serializers.serialize(
      object.factorId,
      specifiedType: const FullType(String),
    );
    yield r'code';
    yield serializers.serialize(
      object.code,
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
    AuthCeremoniesMfaChallengeDto object, {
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
    required AuthCeremoniesMfaChallengeDtoBuilder result,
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
        case r'code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.code = valueDes;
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
  AuthCeremoniesMfaChallengeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AuthCeremoniesMfaChallengeDtoBuilder();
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
