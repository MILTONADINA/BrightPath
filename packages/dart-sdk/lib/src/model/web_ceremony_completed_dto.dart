//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'web_ceremony_completed_dto.g.dart';

/// WebCeremonyCompletedDto
///
/// Properties:
/// * [message]
@BuiltValue()
abstract class WebCeremonyCompletedDto
    implements Built<WebCeremonyCompletedDto, WebCeremonyCompletedDtoBuilder> {
  @BuiltValueField(wireName: r'message')
  String get message;

  WebCeremonyCompletedDto._();

  factory WebCeremonyCompletedDto([
    void updates(WebCeremonyCompletedDtoBuilder b),
  ]) = _$WebCeremonyCompletedDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WebCeremonyCompletedDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WebCeremonyCompletedDto> get serializer =>
      _$WebCeremonyCompletedDtoSerializer();
}

class _$WebCeremonyCompletedDtoSerializer
    implements PrimitiveSerializer<WebCeremonyCompletedDto> {
  @override
  final Iterable<Type> types = const [
    WebCeremonyCompletedDto,
    _$WebCeremonyCompletedDto,
  ];

  @override
  final String wireName = r'WebCeremonyCompletedDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WebCeremonyCompletedDto object, {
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
    WebCeremonyCompletedDto object, {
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
    required WebCeremonyCompletedDtoBuilder result,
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
  WebCeremonyCompletedDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WebCeremonyCompletedDtoBuilder();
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
