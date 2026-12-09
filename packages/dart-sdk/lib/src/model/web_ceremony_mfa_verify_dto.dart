//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'web_ceremony_mfa_verify_dto.g.dart';

/// WebCeremonyMfaVerifyDto
///
/// Properties:
/// * [factorRef] - Opaque reference of the pending factor.
/// * [code] - Current TOTP code.
@BuiltValue()
abstract class WebCeremonyMfaVerifyDto
    implements Built<WebCeremonyMfaVerifyDto, WebCeremonyMfaVerifyDtoBuilder> {
  /// Opaque reference of the pending factor.
  @BuiltValueField(wireName: r'factor_ref')
  String get factorRef;

  /// Current TOTP code.
  @BuiltValueField(wireName: r'code')
  String get code;

  WebCeremonyMfaVerifyDto._();

  factory WebCeremonyMfaVerifyDto([
    void updates(WebCeremonyMfaVerifyDtoBuilder b),
  ]) = _$WebCeremonyMfaVerifyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WebCeremonyMfaVerifyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WebCeremonyMfaVerifyDto> get serializer =>
      _$WebCeremonyMfaVerifyDtoSerializer();
}

class _$WebCeremonyMfaVerifyDtoSerializer
    implements PrimitiveSerializer<WebCeremonyMfaVerifyDto> {
  @override
  final Iterable<Type> types = const [
    WebCeremonyMfaVerifyDto,
    _$WebCeremonyMfaVerifyDto,
  ];

  @override
  final String wireName = r'WebCeremonyMfaVerifyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WebCeremonyMfaVerifyDto object, {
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
    WebCeremonyMfaVerifyDto object, {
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
    required WebCeremonyMfaVerifyDtoBuilder result,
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
  WebCeremonyMfaVerifyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WebCeremonyMfaVerifyDtoBuilder();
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
