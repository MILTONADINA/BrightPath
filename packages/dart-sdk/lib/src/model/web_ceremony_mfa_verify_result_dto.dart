//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'web_ceremony_mfa_verify_result_dto.g.dart';

/// WebCeremonyMfaVerifyResultDto
///
/// Properties:
/// * [status]
/// * [sessionsRevoked] - True when every session was revoked (replacement); sign in again.
/// * [csrfToken] - Present only when this call rotated the session handle: the session-bound CSRF value for the new handle, to send as X-BP-CSRF on every later unsafe request. The previous value is refused.
@BuiltValue()
abstract class WebCeremonyMfaVerifyResultDto
    implements
        Built<WebCeremonyMfaVerifyResultDto,
            WebCeremonyMfaVerifyResultDtoBuilder> {
  @BuiltValueField(wireName: r'status')
  WebCeremonyMfaVerifyResultDtoStatusEnum get status;
  // enum statusEnum {  ACTIVATED,  REPLACED,  VERIFIED,  };

  /// True when every session was revoked (replacement); sign in again.
  @BuiltValueField(wireName: r'sessions_revoked')
  bool get sessionsRevoked;

  /// Present only when this call rotated the session handle: the session-bound CSRF value for the new handle, to send as X-BP-CSRF on every later unsafe request. The previous value is refused.
  @BuiltValueField(wireName: r'csrfToken')
  String? get csrfToken;

  WebCeremonyMfaVerifyResultDto._();

  factory WebCeremonyMfaVerifyResultDto(
          [void updates(WebCeremonyMfaVerifyResultDtoBuilder b)]) =
      _$WebCeremonyMfaVerifyResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WebCeremonyMfaVerifyResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WebCeremonyMfaVerifyResultDto> get serializer =>
      _$WebCeremonyMfaVerifyResultDtoSerializer();
}

class _$WebCeremonyMfaVerifyResultDtoSerializer
    implements PrimitiveSerializer<WebCeremonyMfaVerifyResultDto> {
  @override
  final Iterable<Type> types = const [
    WebCeremonyMfaVerifyResultDto,
    _$WebCeremonyMfaVerifyResultDto
  ];

  @override
  final String wireName = r'WebCeremonyMfaVerifyResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WebCeremonyMfaVerifyResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(WebCeremonyMfaVerifyResultDtoStatusEnum),
    );
    yield r'sessions_revoked';
    yield serializers.serialize(
      object.sessionsRevoked,
      specifiedType: const FullType(bool),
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
    WebCeremonyMfaVerifyResultDto object, {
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
    required WebCeremonyMfaVerifyResultDtoBuilder result,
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
                const FullType(WebCeremonyMfaVerifyResultDtoStatusEnum),
          ) as WebCeremonyMfaVerifyResultDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'sessions_revoked':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.sessionsRevoked = valueDes;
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
  WebCeremonyMfaVerifyResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WebCeremonyMfaVerifyResultDtoBuilder();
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

class WebCeremonyMfaVerifyResultDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ACTIVATED')
  static const WebCeremonyMfaVerifyResultDtoStatusEnum ACTIVATED =
      _$webCeremonyMfaVerifyResultDtoStatusEnum_ACTIVATED;
  @BuiltValueEnumConst(wireName: r'REPLACED')
  static const WebCeremonyMfaVerifyResultDtoStatusEnum REPLACED =
      _$webCeremonyMfaVerifyResultDtoStatusEnum_REPLACED;
  @BuiltValueEnumConst(wireName: r'VERIFIED')
  static const WebCeremonyMfaVerifyResultDtoStatusEnum VERIFIED =
      _$webCeremonyMfaVerifyResultDtoStatusEnum_VERIFIED;

  static Serializer<WebCeremonyMfaVerifyResultDtoStatusEnum> get serializer =>
      _$webCeremonyMfaVerifyResultDtoStatusEnumSerializer;

  const WebCeremonyMfaVerifyResultDtoStatusEnum._(String name) : super(name);

  static BuiltSet<WebCeremonyMfaVerifyResultDtoStatusEnum> get values =>
      _$webCeremonyMfaVerifyResultDtoStatusEnumValues;
  static WebCeremonyMfaVerifyResultDtoStatusEnum valueOf(String name) =>
      _$webCeremonyMfaVerifyResultDtoStatusEnumValueOf(name);
}
