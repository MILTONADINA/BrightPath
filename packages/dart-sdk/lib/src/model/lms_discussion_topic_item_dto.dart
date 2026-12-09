//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_discussion_topic_item_dto.g.dart';

/// LmsDiscussionTopicItemDto
///
/// Properties:
/// * [id]
/// * [forumId]
/// * [authorId]
/// * [createdAt]
/// * [excerpt] - Plain-text opening of the topic body (bounded projection).
/// * [published] - false only for the caller’s own unpublished draft; other drafts are never listed.
/// * [locked] - Thread lock state from the lock transitions.
/// * [version] - Current topic version (base_version for publish, lock, reopen).
@BuiltValue()
abstract class LmsDiscussionTopicItemDto
    implements
        Built<LmsDiscussionTopicItemDto, LmsDiscussionTopicItemDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'forum_id')
  String get forumId;

  @BuiltValueField(wireName: r'author_id')
  String get authorId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  /// Plain-text opening of the topic body (bounded projection).
  @BuiltValueField(wireName: r'excerpt')
  String get excerpt;

  /// false only for the caller’s own unpublished draft; other drafts are never listed.
  @BuiltValueField(wireName: r'published')
  bool get published;

  /// Thread lock state from the lock transitions.
  @BuiltValueField(wireName: r'locked')
  bool get locked;

  /// Current topic version (base_version for publish, lock, reopen).
  @BuiltValueField(wireName: r'version')
  num get version;

  LmsDiscussionTopicItemDto._();

  factory LmsDiscussionTopicItemDto([
    void updates(LmsDiscussionTopicItemDtoBuilder b),
  ]) = _$LmsDiscussionTopicItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsDiscussionTopicItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsDiscussionTopicItemDto> get serializer =>
      _$LmsDiscussionTopicItemDtoSerializer();
}

class _$LmsDiscussionTopicItemDtoSerializer
    implements PrimitiveSerializer<LmsDiscussionTopicItemDto> {
  @override
  final Iterable<Type> types = const [
    LmsDiscussionTopicItemDto,
    _$LmsDiscussionTopicItemDto,
  ];

  @override
  final String wireName = r'LmsDiscussionTopicItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsDiscussionTopicItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'forum_id';
    yield serializers.serialize(
      object.forumId,
      specifiedType: const FullType(String),
    );
    yield r'author_id';
    yield serializers.serialize(
      object.authorId,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'excerpt';
    yield serializers.serialize(
      object.excerpt,
      specifiedType: const FullType(String),
    );
    yield r'published';
    yield serializers.serialize(
      object.published,
      specifiedType: const FullType(bool),
    );
    yield r'locked';
    yield serializers.serialize(
      object.locked,
      specifiedType: const FullType(bool),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsDiscussionTopicItemDto object, {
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
    required LmsDiscussionTopicItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'forum_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.forumId = valueDes;
          break;
        case r'author_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.authorId = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        case r'excerpt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.excerpt = valueDes;
          break;
        case r'published':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.published = valueDes;
          break;
        case r'locked':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.locked = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsDiscussionTopicItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsDiscussionTopicItemDtoBuilder();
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
