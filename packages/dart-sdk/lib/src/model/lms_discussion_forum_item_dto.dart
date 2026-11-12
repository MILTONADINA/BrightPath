//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_discussion_forum_item_dto.g.dart';

/// LmsDiscussionForumItemDto
///
/// Properties:
/// * [id]
/// * [title]
/// * [description]
/// * [classId]
/// * [createdAt]
/// * [forumLocked] - Legacy forum-level lock flag (read-only). Thread locks are transitions; see the thread view.
@BuiltValue()
abstract class LmsDiscussionForumItemDto
    implements
        Built<LmsDiscussionForumItemDto, LmsDiscussionForumItemDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'title')
  String get title;

  @BuiltValueField(wireName: r'description')
  String? get description;

  @BuiltValueField(wireName: r'class_id')
  String get classId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  /// Legacy forum-level lock flag (read-only). Thread locks are transitions; see the thread view.
  @BuiltValueField(wireName: r'forum_locked')
  bool get forumLocked;

  LmsDiscussionForumItemDto._();

  factory LmsDiscussionForumItemDto([
    void updates(LmsDiscussionForumItemDtoBuilder b),
  ]) = _$LmsDiscussionForumItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsDiscussionForumItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsDiscussionForumItemDto> get serializer =>
      _$LmsDiscussionForumItemDtoSerializer();
}

class _$LmsDiscussionForumItemDtoSerializer
    implements PrimitiveSerializer<LmsDiscussionForumItemDto> {
  @override
  final Iterable<Type> types = const [
    LmsDiscussionForumItemDto,
    _$LmsDiscussionForumItemDto,
  ];

  @override
  final String wireName = r'LmsDiscussionForumItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsDiscussionForumItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'title';
    yield serializers.serialize(
      object.title,
      specifiedType: const FullType(String),
    );
    yield r'description';
    yield object.description == null
        ? null
        : serializers.serialize(
            object.description,
            specifiedType: const FullType.nullable(String),
          );
    yield r'class_id';
    yield serializers.serialize(
      object.classId,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'forum_locked';
    yield serializers.serialize(
      object.forumLocked,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsDiscussionForumItemDto object, {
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
    required LmsDiscussionForumItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'title':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.title = valueDes;
          break;
        case r'description':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.description = valueDes;
          break;
        case r'class_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.classId = valueDes;
          break;
        case r'created_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.createdAt = valueDes;
          break;
        case r'forum_locked':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.forumLocked = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsDiscussionForumItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsDiscussionForumItemDtoBuilder();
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
