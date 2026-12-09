//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'publish_recognition_dto.g.dart';

/// PublishRecognitionDto
///
/// Properties:
/// * [audience] - Audience the consent covers
/// * [intentId]
@BuiltValue()
abstract class PublishRecognitionDto
    implements Built<PublishRecognitionDto, PublishRecognitionDtoBuilder> {
  /// Audience the consent covers
  @BuiltValueField(wireName: r'audience')
  String get audience;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  PublishRecognitionDto._();

  factory PublishRecognitionDto([
    void updates(PublishRecognitionDtoBuilder b),
  ]) = _$PublishRecognitionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PublishRecognitionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PublishRecognitionDto> get serializer =>
      _$PublishRecognitionDtoSerializer();
}

class _$PublishRecognitionDtoSerializer
    implements PrimitiveSerializer<PublishRecognitionDto> {
  @override
  final Iterable<Type> types = const [
    PublishRecognitionDto,
    _$PublishRecognitionDto,
  ];

  @override
  final String wireName = r'PublishRecognitionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PublishRecognitionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'audience';
    yield serializers.serialize(
      object.audience,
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
    PublishRecognitionDto object, {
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
    required PublishRecognitionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'audience':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.audience = valueDes;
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
  PublishRecognitionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PublishRecognitionDtoBuilder();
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
