//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'web_ceremony_mfa_replace_dto.g.dart';

/// WebCeremonyMfaReplaceDto
///
/// Properties:
/// * [factorRef] - Opaque reference of the active factor to replace.
/// * [intentId]
@BuiltValue()
abstract class WebCeremonyMfaReplaceDto
    implements
        Built<WebCeremonyMfaReplaceDto, WebCeremonyMfaReplaceDtoBuilder> {
  /// Opaque reference of the active factor to replace.
  @BuiltValueField(wireName: r'factor_ref')
  String get factorRef;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  WebCeremonyMfaReplaceDto._();

  factory WebCeremonyMfaReplaceDto([
    void updates(WebCeremonyMfaReplaceDtoBuilder b),
  ]) = _$WebCeremonyMfaReplaceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WebCeremonyMfaReplaceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WebCeremonyMfaReplaceDto> get serializer =>
      _$WebCeremonyMfaReplaceDtoSerializer();
}

class _$WebCeremonyMfaReplaceDtoSerializer
    implements PrimitiveSerializer<WebCeremonyMfaReplaceDto> {
  @override
  final Iterable<Type> types = const [
    WebCeremonyMfaReplaceDto,
    _$WebCeremonyMfaReplaceDto,
  ];

  @override
  final String wireName = r'WebCeremonyMfaReplaceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WebCeremonyMfaReplaceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'factor_ref';
    yield serializers.serialize(
      object.factorRef,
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
    WebCeremonyMfaReplaceDto object, {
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
    required WebCeremonyMfaReplaceDtoBuilder result,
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
  WebCeremonyMfaReplaceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WebCeremonyMfaReplaceDtoBuilder();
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
