//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'mfa_challenge_dto.g.dart';

/// MfaChallengeDto
///
/// Properties:
/// * [code]
@BuiltValue()
abstract class MfaChallengeDto
    implements Built<MfaChallengeDto, MfaChallengeDtoBuilder> {
  @BuiltValueField(wireName: r'code')
  String get code;

  MfaChallengeDto._();

  factory MfaChallengeDto([void updates(MfaChallengeDtoBuilder b)]) =
      _$MfaChallengeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(MfaChallengeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<MfaChallengeDto> get serializer =>
      _$MfaChallengeDtoSerializer();
}

class _$MfaChallengeDtoSerializer
    implements PrimitiveSerializer<MfaChallengeDto> {
  @override
  final Iterable<Type> types = const [MfaChallengeDto, _$MfaChallengeDto];

  @override
  final String wireName = r'MfaChallengeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    MfaChallengeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'code';
    yield serializers.serialize(
      object.code,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    MfaChallengeDto object, {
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
    required MfaChallengeDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'code':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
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
  MfaChallengeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = MfaChallengeDtoBuilder();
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
