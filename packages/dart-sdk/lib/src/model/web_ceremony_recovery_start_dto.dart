//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'web_ceremony_recovery_start_dto.g.dart';

/// WebCeremonyRecoveryStartDto
///
/// Properties:
/// * [email]
@BuiltValue()
abstract class WebCeremonyRecoveryStartDto
    implements
        Built<WebCeremonyRecoveryStartDto, WebCeremonyRecoveryStartDtoBuilder> {
  @BuiltValueField(wireName: r'email')
  String get email;

  WebCeremonyRecoveryStartDto._();

  factory WebCeremonyRecoveryStartDto([
    void updates(WebCeremonyRecoveryStartDtoBuilder b),
  ]) = _$WebCeremonyRecoveryStartDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WebCeremonyRecoveryStartDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WebCeremonyRecoveryStartDto> get serializer =>
      _$WebCeremonyRecoveryStartDtoSerializer();
}

class _$WebCeremonyRecoveryStartDtoSerializer
    implements PrimitiveSerializer<WebCeremonyRecoveryStartDto> {
  @override
  final Iterable<Type> types = const [
    WebCeremonyRecoveryStartDto,
    _$WebCeremonyRecoveryStartDto,
  ];

  @override
  final String wireName = r'WebCeremonyRecoveryStartDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WebCeremonyRecoveryStartDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'email';
    yield serializers.serialize(
      object.email,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    WebCeremonyRecoveryStartDto object, {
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
    required WebCeremonyRecoveryStartDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'email':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.email = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WebCeremonyRecoveryStartDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WebCeremonyRecoveryStartDtoBuilder();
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
