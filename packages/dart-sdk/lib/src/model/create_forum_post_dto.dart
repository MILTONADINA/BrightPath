//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_forum_post_dto.g.dart';

/// CreateForumPostDto
///
/// Properties:
/// * [content]
/// * [parentPostId]
/// * [attachments]
@BuiltValue()
abstract class CreateForumPostDto
    implements Built<CreateForumPostDto, CreateForumPostDtoBuilder> {
  @BuiltValueField(wireName: r'content')
  String get content;

  @BuiltValueField(wireName: r'parent_post_id')
  String? get parentPostId;

  @BuiltValueField(wireName: r'attachments')
  JsonObject? get attachments;

  CreateForumPostDto._();

  factory CreateForumPostDto([void updates(CreateForumPostDtoBuilder b)]) =
      _$CreateForumPostDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateForumPostDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateForumPostDto> get serializer =>
      _$CreateForumPostDtoSerializer();
}

class _$CreateForumPostDtoSerializer
    implements PrimitiveSerializer<CreateForumPostDto> {
  @override
  final Iterable<Type> types = const [CreateForumPostDto, _$CreateForumPostDto];

  @override
  final String wireName = r'CreateForumPostDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateForumPostDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'content';
    yield serializers.serialize(
      object.content,
      specifiedType: const FullType(String),
    );
    if (object.parentPostId != null) {
      yield r'parent_post_id';
      yield serializers.serialize(
        object.parentPostId,
        specifiedType: const FullType(String),
      );
    }
    if (object.attachments != null) {
      yield r'attachments';
      yield serializers.serialize(
        object.attachments,
        specifiedType: const FullType(JsonObject),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateForumPostDto object, {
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
    required CreateForumPostDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'content':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.content = valueDes;
          break;
        case r'parent_post_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.parentPostId = valueDes;
          break;
        case r'attachments':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
          result.attachments = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateForumPostDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateForumPostDtoBuilder();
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
