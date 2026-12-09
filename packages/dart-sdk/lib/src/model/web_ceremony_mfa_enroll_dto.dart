//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'web_ceremony_mfa_enroll_dto.g.dart';

/// WebCeremonyMfaEnrollDto
///
/// Properties:
/// * [intentId]
@BuiltValue()
abstract class WebCeremonyMfaEnrollDto
    implements Built<WebCeremonyMfaEnrollDto, WebCeremonyMfaEnrollDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  WebCeremonyMfaEnrollDto._();

  factory WebCeremonyMfaEnrollDto([
    void updates(WebCeremonyMfaEnrollDtoBuilder b),
  ]) = _$WebCeremonyMfaEnrollDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WebCeremonyMfaEnrollDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WebCeremonyMfaEnrollDto> get serializer =>
      _$WebCeremonyMfaEnrollDtoSerializer();
}

class _$WebCeremonyMfaEnrollDtoSerializer
    implements PrimitiveSerializer<WebCeremonyMfaEnrollDto> {
  @override
  final Iterable<Type> types = const [
    WebCeremonyMfaEnrollDto,
    _$WebCeremonyMfaEnrollDto,
  ];

  @override
  final String wireName = r'WebCeremonyMfaEnrollDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WebCeremonyMfaEnrollDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    WebCeremonyMfaEnrollDto object, {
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
    required WebCeremonyMfaEnrollDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
  WebCeremonyMfaEnrollDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WebCeremonyMfaEnrollDtoBuilder();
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
