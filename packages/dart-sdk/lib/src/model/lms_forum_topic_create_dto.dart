//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_forum_topic_create_dto.g.dart';

/// LmsForumTopicCreateDto
///
/// Properties:
/// * [title]
/// * [body] - Rich-text document: doc, paragraph, text (marks bold/italic), bullet_list, ordered_list, list_item, hard_break. 64 KiB, depth 8, 200 nodes.
/// * [intentId]
@BuiltValue()
abstract class LmsForumTopicCreateDto
    implements Built<LmsForumTopicCreateDto, LmsForumTopicCreateDtoBuilder> {
  @BuiltValueField(wireName: r'title')
  String get title;

  /// Rich-text document: doc, paragraph, text (marks bold/italic), bullet_list, ordered_list, list_item, hard_break. 64 KiB, depth 8, 200 nodes.
  @BuiltValueField(wireName: r'body')
  BuiltMap<String, JsonObject?> get body;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  LmsForumTopicCreateDto._();

  factory LmsForumTopicCreateDto([
    void updates(LmsForumTopicCreateDtoBuilder b),
  ]) = _$LmsForumTopicCreateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsForumTopicCreateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsForumTopicCreateDto> get serializer =>
      _$LmsForumTopicCreateDtoSerializer();
}

class _$LmsForumTopicCreateDtoSerializer
    implements PrimitiveSerializer<LmsForumTopicCreateDto> {
  @override
  final Iterable<Type> types = const [
    LmsForumTopicCreateDto,
    _$LmsForumTopicCreateDto,
  ];

  @override
  final String wireName = r'LmsForumTopicCreateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsForumTopicCreateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'title';
    yield serializers.serialize(
      object.title,
      specifiedType: const FullType(String),
    );
    yield r'body';
    yield serializers.serialize(
      object.body,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType.nullable(JsonObject),
      ]),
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
    LmsForumTopicCreateDto object, {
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
    required LmsForumTopicCreateDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'title':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.title = valueDes;
          break;
        case r'body':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>;
          result.body.replace(valueDes);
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
  LmsForumTopicCreateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsForumTopicCreateDtoBuilder();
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
