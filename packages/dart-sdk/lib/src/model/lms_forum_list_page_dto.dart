//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/lms_forum_list_item_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_forum_list_page_dto.g.dart';

/// LmsForumListPageDto
///
/// Properties:
/// * [items]
/// * [nextCursor]
@BuiltValue()
abstract class LmsForumListPageDto
    implements Built<LmsForumListPageDto, LmsForumListPageDtoBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<LmsForumListItemDto> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  LmsForumListPageDto._();

  factory LmsForumListPageDto([void updates(LmsForumListPageDtoBuilder b)]) =
      _$LmsForumListPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsForumListPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsForumListPageDto> get serializer =>
      _$LmsForumListPageDtoSerializer();
}

class _$LmsForumListPageDtoSerializer
    implements PrimitiveSerializer<LmsForumListPageDto> {
  @override
  final Iterable<Type> types = const [
    LmsForumListPageDto,
    _$LmsForumListPageDto,
  ];

  @override
  final String wireName = r'LmsForumListPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsForumListPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [FullType(LmsForumListItemDto)]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsForumListPageDto object, {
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
    required LmsForumListPageDtoBuilder result,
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
                      FullType(LmsForumListItemDto),
                    ]),
                  )
                  as BuiltList<LmsForumListItemDto>;
          result.items.replace(valueDes);
          break;
        case r'next_cursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsForumListPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsForumListPageDtoBuilder();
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
