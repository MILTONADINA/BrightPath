//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'web_ceremony_accepted_dto.g.dart';

/// WebCeremonyAcceptedDto
///
/// Properties:
/// * [message]
@BuiltValue()
abstract class WebCeremonyAcceptedDto
    implements Built<WebCeremonyAcceptedDto, WebCeremonyAcceptedDtoBuilder> {
  @BuiltValueField(wireName: r'message')
  String get message;

  WebCeremonyAcceptedDto._();

  factory WebCeremonyAcceptedDto([
    void updates(WebCeremonyAcceptedDtoBuilder b),
  ]) = _$WebCeremonyAcceptedDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WebCeremonyAcceptedDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WebCeremonyAcceptedDto> get serializer =>
      _$WebCeremonyAcceptedDtoSerializer();
}

class _$WebCeremonyAcceptedDtoSerializer
    implements PrimitiveSerializer<WebCeremonyAcceptedDto> {
  @override
  final Iterable<Type> types = const [
    WebCeremonyAcceptedDto,
    _$WebCeremonyAcceptedDto,
  ];

  @override
  final String wireName = r'WebCeremonyAcceptedDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WebCeremonyAcceptedDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'message';
    yield serializers.serialize(
      object.message,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    WebCeremonyAcceptedDto object, {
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
    required WebCeremonyAcceptedDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'message':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.message = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WebCeremonyAcceptedDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WebCeremonyAcceptedDtoBuilder();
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
