//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/lms_discussion_keyset_cursor_dto.dart';
import 'package:brightpath_api/src/model/lms_discussion_forum_item_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_discussion_forum_page_dto.g.dart';

/// LmsDiscussionForumPageDto
///
/// Properties:
/// * [items]
/// * [nextCursor]
@BuiltValue()
abstract class LmsDiscussionForumPageDto
    implements
        Built<LmsDiscussionForumPageDto, LmsDiscussionForumPageDtoBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<LmsDiscussionForumItemDto> get items;

  @BuiltValueField(wireName: r'next_cursor')
  LmsDiscussionKeysetCursorDto? get nextCursor;

  LmsDiscussionForumPageDto._();

  factory LmsDiscussionForumPageDto([
    void updates(LmsDiscussionForumPageDtoBuilder b),
  ]) = _$LmsDiscussionForumPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsDiscussionForumPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsDiscussionForumPageDto> get serializer =>
      _$LmsDiscussionForumPageDtoSerializer();
}

class _$LmsDiscussionForumPageDtoSerializer
    implements PrimitiveSerializer<LmsDiscussionForumPageDto> {
  @override
  final Iterable<Type> types = const [
    LmsDiscussionForumPageDto,
    _$LmsDiscussionForumPageDto,
  ];

  @override
  final String wireName = r'LmsDiscussionForumPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsDiscussionForumPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(LmsDiscussionForumItemDto),
      ]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(
              LmsDiscussionKeysetCursorDto,
            ),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsDiscussionForumPageDto object, {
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
    required LmsDiscussionForumPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [
              FullType(LmsDiscussionForumItemDto),
            ]),
          ) as BuiltList<LmsDiscussionForumItemDto>;
          result.items.replace(valueDes);
          break;
        case r'next_cursor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(
              LmsDiscussionKeysetCursorDto,
            ),
          ) as LmsDiscussionKeysetCursorDto?;
          if (valueDes == null) continue;
          result.nextCursor.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsDiscussionForumPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsDiscussionForumPageDtoBuilder();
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
