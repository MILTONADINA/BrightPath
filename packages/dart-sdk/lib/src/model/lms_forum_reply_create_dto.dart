//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_forum_reply_create_dto.g.dart';

/// LmsForumReplyCreateDto
///
/// Properties:
/// * [body] - Rich-text document: doc, paragraph, text (marks bold/italic), bullet_list, ordered_list, list_item, hard_break. 64 KiB, depth 8, 200 nodes.
/// * [parentReplyId]
/// * [intentId]
@BuiltValue()
abstract class LmsForumReplyCreateDto
    implements Built<LmsForumReplyCreateDto, LmsForumReplyCreateDtoBuilder> {
  /// Rich-text document: doc, paragraph, text (marks bold/italic), bullet_list, ordered_list, list_item, hard_break. 64 KiB, depth 8, 200 nodes.
  @BuiltValueField(wireName: r'body')
  BuiltMap<String, JsonObject?> get body;

  @BuiltValueField(wireName: r'parent_reply_id')
  String? get parentReplyId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  LmsForumReplyCreateDto._();

  factory LmsForumReplyCreateDto([
    void updates(LmsForumReplyCreateDtoBuilder b),
  ]) = _$LmsForumReplyCreateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsForumReplyCreateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsForumReplyCreateDto> get serializer =>
      _$LmsForumReplyCreateDtoSerializer();
}

class _$LmsForumReplyCreateDtoSerializer
    implements PrimitiveSerializer<LmsForumReplyCreateDto> {
  @override
  final Iterable<Type> types = const [
    LmsForumReplyCreateDto,
    _$LmsForumReplyCreateDto,
  ];

  @override
  final String wireName = r'LmsForumReplyCreateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsForumReplyCreateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'body';
    yield serializers.serialize(
      object.body,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType.nullable(JsonObject),
      ]),
    );
    if (object.parentReplyId != null) {
      yield r'parent_reply_id';
      yield serializers.serialize(
        object.parentReplyId,
        specifiedType: const FullType(String),
      );
    }
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsForumReplyCreateDto object, {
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
    required LmsForumReplyCreateDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
        case r'parent_reply_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.parentReplyId = valueDes;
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
  LmsForumReplyCreateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsForumReplyCreateDtoBuilder();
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
