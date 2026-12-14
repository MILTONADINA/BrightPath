//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'web_ceremony_mfa_challenge_result_dto.g.dart';

/// WebCeremonyMfaChallengeResultDto
///
/// Properties:
/// * [status]
/// * [csrfToken] - Present only when this call rotated the session handle: the session-bound CSRF value for the new handle, to send as X-BP-CSRF on every later unsafe request. The previous value is refused.
@BuiltValue()
abstract class WebCeremonyMfaChallengeResultDto
    implements
        Built<WebCeremonyMfaChallengeResultDto,
            WebCeremonyMfaChallengeResultDtoBuilder> {
  @BuiltValueField(wireName: r'status')
  WebCeremonyMfaChallengeResultDtoStatusEnum get status;
  // enum statusEnum {  VERIFIED,  };

  /// Present only when this call rotated the session handle: the session-bound CSRF value for the new handle, to send as X-BP-CSRF on every later unsafe request. The previous value is refused.
  @BuiltValueField(wireName: r'csrfToken')
  String? get csrfToken;

  WebCeremonyMfaChallengeResultDto._();

  factory WebCeremonyMfaChallengeResultDto(
          [void updates(WebCeremonyMfaChallengeResultDtoBuilder b)]) =
      _$WebCeremonyMfaChallengeResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WebCeremonyMfaChallengeResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WebCeremonyMfaChallengeResultDto> get serializer =>
      _$WebCeremonyMfaChallengeResultDtoSerializer();
}

class _$WebCeremonyMfaChallengeResultDtoSerializer
    implements PrimitiveSerializer<WebCeremonyMfaChallengeResultDto> {
  @override
  final Iterable<Type> types = const [
    WebCeremonyMfaChallengeResultDto,
    _$WebCeremonyMfaChallengeResultDto
  ];

  @override
  final String wireName = r'WebCeremonyMfaChallengeResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WebCeremonyMfaChallengeResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(WebCeremonyMfaChallengeResultDtoStatusEnum),
    );
    if (object.csrfToken != null) {
      yield r'csrfToken';
      yield serializers.serialize(
        object.csrfToken,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    WebCeremonyMfaChallengeResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required WebCeremonyMfaChallengeResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(WebCeremonyMfaChallengeResultDtoStatusEnum),
          ) as WebCeremonyMfaChallengeResultDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'csrfToken':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.csrfToken = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WebCeremonyMfaChallengeResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WebCeremonyMfaChallengeResultDtoBuilder();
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

class WebCeremonyMfaChallengeResultDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'VERIFIED')
  static const WebCeremonyMfaChallengeResultDtoStatusEnum VERIFIED =
      _$webCeremonyMfaChallengeResultDtoStatusEnum_VERIFIED;

  static Serializer<WebCeremonyMfaChallengeResultDtoStatusEnum>
      get serializer => _$webCeremonyMfaChallengeResultDtoStatusEnumSerializer;

  const WebCeremonyMfaChallengeResultDtoStatusEnum._(String name) : super(name);

  static BuiltSet<WebCeremonyMfaChallengeResultDtoStatusEnum> get values =>
      _$webCeremonyMfaChallengeResultDtoStatusEnumValues;
  static WebCeremonyMfaChallengeResultDtoStatusEnum valueOf(String name) =>
      _$webCeremonyMfaChallengeResultDtoStatusEnumValueOf(name);
}
