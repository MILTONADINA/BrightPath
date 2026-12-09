//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'publish_media_dto.g.dart';

/// PublishMediaDto
///
/// Properties:
/// * [mediaObjectId]
/// * [learnerId]
/// * [audience]
/// * [intentId]
@BuiltValue()
abstract class PublishMediaDto
    implements Built<PublishMediaDto, PublishMediaDtoBuilder> {
  @BuiltValueField(wireName: r'media_object_id')
  String get mediaObjectId;

  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  @BuiltValueField(wireName: r'audience')
  String get audience;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  PublishMediaDto._();

  factory PublishMediaDto([void updates(PublishMediaDtoBuilder b)]) =
      _$PublishMediaDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PublishMediaDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PublishMediaDto> get serializer =>
      _$PublishMediaDtoSerializer();
}

class _$PublishMediaDtoSerializer
    implements PrimitiveSerializer<PublishMediaDto> {
  @override
  final Iterable<Type> types = const [PublishMediaDto, _$PublishMediaDto];

  @override
  final String wireName = r'PublishMediaDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PublishMediaDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'media_object_id';
    yield serializers.serialize(
      object.mediaObjectId,
      specifiedType: const FullType(String),
    );
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
      specifiedType: const FullType(String),
    );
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
    PublishMediaDto object, {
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
    required PublishMediaDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'media_object_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.mediaObjectId = valueDes;
          break;
        case r'learner_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerId = valueDes;
          break;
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
  PublishMediaDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PublishMediaDtoBuilder();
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
