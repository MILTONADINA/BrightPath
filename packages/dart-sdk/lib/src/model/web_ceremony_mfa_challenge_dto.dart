//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'web_ceremony_mfa_challenge_dto.g.dart';

/// WebCeremonyMfaChallengeDto
///
/// Properties:
/// * [factorRef] - Opaque reference of the pending factor.
/// * [code] - Current TOTP code.
@BuiltValue()
abstract class WebCeremonyMfaChallengeDto
    implements
        Built<WebCeremonyMfaChallengeDto, WebCeremonyMfaChallengeDtoBuilder> {
  /// Opaque reference of the pending factor.
  @BuiltValueField(wireName: r'factor_ref')
  String get factorRef;

  /// Current TOTP code.
  @BuiltValueField(wireName: r'code')
  String get code;

  WebCeremonyMfaChallengeDto._();

  factory WebCeremonyMfaChallengeDto([
    void updates(WebCeremonyMfaChallengeDtoBuilder b),
  ]) = _$WebCeremonyMfaChallengeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WebCeremonyMfaChallengeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WebCeremonyMfaChallengeDto> get serializer =>
      _$WebCeremonyMfaChallengeDtoSerializer();
}

class _$WebCeremonyMfaChallengeDtoSerializer
    implements PrimitiveSerializer<WebCeremonyMfaChallengeDto> {
  @override
  final Iterable<Type> types = const [
    WebCeremonyMfaChallengeDto,
    _$WebCeremonyMfaChallengeDto,
  ];

  @override
  final String wireName = r'WebCeremonyMfaChallengeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WebCeremonyMfaChallengeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'factor_ref';
    yield serializers.serialize(
      object.factorRef,
      specifiedType: const FullType(String),
    );
    yield r'code';
    yield serializers.serialize(
      object.code,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    WebCeremonyMfaChallengeDto object, {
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
    required WebCeremonyMfaChallengeDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'factor_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.factorRef = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WebCeremonyMfaChallengeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WebCeremonyMfaChallengeDtoBuilder();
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
