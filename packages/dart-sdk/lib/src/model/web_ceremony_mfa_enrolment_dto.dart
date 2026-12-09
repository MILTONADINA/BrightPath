//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'web_ceremony_mfa_enrolment_dto.g.dart';

/// WebCeremonyMfaEnrolmentDto
///
/// Properties:
/// * [factorRef]
/// * [otpauthUri] - otpauth:// URI shown once for the authenticator app; never logged or stored by BrightPath.
/// * [expiresAt]
@BuiltValue()
abstract class WebCeremonyMfaEnrolmentDto
    implements
        Built<WebCeremonyMfaEnrolmentDto, WebCeremonyMfaEnrolmentDtoBuilder> {
  @BuiltValueField(wireName: r'factor_ref')
  String get factorRef;

  /// otpauth:// URI shown once for the authenticator app; never logged or stored by BrightPath.
  @BuiltValueField(wireName: r'otpauth_uri')
  String get otpauthUri;

  @BuiltValueField(wireName: r'expires_at')
  DateTime get expiresAt;

  WebCeremonyMfaEnrolmentDto._();

  factory WebCeremonyMfaEnrolmentDto([
    void updates(WebCeremonyMfaEnrolmentDtoBuilder b),
  ]) = _$WebCeremonyMfaEnrolmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WebCeremonyMfaEnrolmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WebCeremonyMfaEnrolmentDto> get serializer =>
      _$WebCeremonyMfaEnrolmentDtoSerializer();
}

class _$WebCeremonyMfaEnrolmentDtoSerializer
    implements PrimitiveSerializer<WebCeremonyMfaEnrolmentDto> {
  @override
  final Iterable<Type> types = const [
    WebCeremonyMfaEnrolmentDto,
    _$WebCeremonyMfaEnrolmentDto,
  ];

  @override
  final String wireName = r'WebCeremonyMfaEnrolmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WebCeremonyMfaEnrolmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'factor_ref';
    yield serializers.serialize(
      object.factorRef,
      specifiedType: const FullType(String),
    );
    yield r'otpauth_uri';
    yield serializers.serialize(
      object.otpauthUri,
      specifiedType: const FullType(String),
    );
    yield r'expires_at';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    WebCeremonyMfaEnrolmentDto object, {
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
    required WebCeremonyMfaEnrolmentDtoBuilder result,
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
        case r'otpauth_uri':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.otpauthUri = valueDes;
          break;
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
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
  WebCeremonyMfaEnrolmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WebCeremonyMfaEnrolmentDtoBuilder();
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
