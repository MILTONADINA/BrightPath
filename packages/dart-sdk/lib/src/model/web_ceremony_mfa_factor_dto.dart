//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'web_ceremony_mfa_factor_dto.g.dart';

/// WebCeremonyMfaFactorDto
///
/// Properties:
/// * [factorRef]
@BuiltValue()
abstract class WebCeremonyMfaFactorDto
    implements Built<WebCeremonyMfaFactorDto, WebCeremonyMfaFactorDtoBuilder> {
  @BuiltValueField(wireName: r'factor_ref')
  String get factorRef;

  WebCeremonyMfaFactorDto._();

  factory WebCeremonyMfaFactorDto([
    void updates(WebCeremonyMfaFactorDtoBuilder b),
  ]) = _$WebCeremonyMfaFactorDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WebCeremonyMfaFactorDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WebCeremonyMfaFactorDto> get serializer =>
      _$WebCeremonyMfaFactorDtoSerializer();
}

class _$WebCeremonyMfaFactorDtoSerializer
    implements PrimitiveSerializer<WebCeremonyMfaFactorDto> {
  @override
  final Iterable<Type> types = const [
    WebCeremonyMfaFactorDto,
    _$WebCeremonyMfaFactorDto,
  ];

  @override
  final String wireName = r'WebCeremonyMfaFactorDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WebCeremonyMfaFactorDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'factor_ref';
    yield serializers.serialize(
      object.factorRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    WebCeremonyMfaFactorDto object, {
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
    required WebCeremonyMfaFactorDtoBuilder result,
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WebCeremonyMfaFactorDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WebCeremonyMfaFactorDtoBuilder();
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
