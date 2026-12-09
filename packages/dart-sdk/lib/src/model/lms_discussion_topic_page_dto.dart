//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/lms_discussion_topic_item_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/lms_discussion_keyset_cursor_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_discussion_topic_page_dto.g.dart';

/// LmsDiscussionTopicPageDto
///
/// Properties:
/// * [items]
/// * [nextCursor]
@BuiltValue()
abstract class LmsDiscussionTopicPageDto
    implements
        Built<LmsDiscussionTopicPageDto, LmsDiscussionTopicPageDtoBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<LmsDiscussionTopicItemDto> get items;

  @BuiltValueField(wireName: r'next_cursor')
  LmsDiscussionKeysetCursorDto? get nextCursor;

  LmsDiscussionTopicPageDto._();

  factory LmsDiscussionTopicPageDto([
    void updates(LmsDiscussionTopicPageDtoBuilder b),
  ]) = _$LmsDiscussionTopicPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsDiscussionTopicPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsDiscussionTopicPageDto> get serializer =>
      _$LmsDiscussionTopicPageDtoSerializer();
}

class _$LmsDiscussionTopicPageDtoSerializer
    implements PrimitiveSerializer<LmsDiscussionTopicPageDto> {
  @override
  final Iterable<Type> types = const [
    LmsDiscussionTopicPageDto,
    _$LmsDiscussionTopicPageDto,
  ];

  @override
  final String wireName = r'LmsDiscussionTopicPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsDiscussionTopicPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(LmsDiscussionTopicItemDto),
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
    LmsDiscussionTopicPageDto object, {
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
    required LmsDiscussionTopicPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(LmsDiscussionTopicItemDto),
                    ]),
                  )
                  as BuiltList<LmsDiscussionTopicItemDto>;
          result.items.replace(valueDes);
          break;
        case r'next_cursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      LmsDiscussionKeysetCursorDto,
                    ),
                  )
                  as LmsDiscussionKeysetCursorDto?;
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
  LmsDiscussionTopicPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsDiscussionTopicPageDtoBuilder();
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
