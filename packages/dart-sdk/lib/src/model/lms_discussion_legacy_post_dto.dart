//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_discussion_legacy_post_dto.g.dart';

/// LmsDiscussionLegacyPostDto
///
/// Properties:
/// * [content] - Plain text.
/// * [parentPostId] - The contribution this reply answers (required in effect).
/// * [intentId] - Durable intent id (required in effect); a repeat returns the recorded receipt.
/// * [attachments] - Not supported on the migrated path; a value is refused.
@BuiltValue()
abstract class LmsDiscussionLegacyPostDto
    implements
        Built<LmsDiscussionLegacyPostDto, LmsDiscussionLegacyPostDtoBuilder> {
  /// Plain text.
  @BuiltValueField(wireName: r'content')
  String get content;

  /// The contribution this reply answers (required in effect).
  @BuiltValueField(wireName: r'parent_post_id')
  String? get parentPostId;

  /// Durable intent id (required in effect); a repeat returns the recorded receipt.
  @BuiltValueField(wireName: r'intent_id')
  String? get intentId;

  /// Not supported on the migrated path; a value is refused.
  @BuiltValueField(wireName: r'attachments')
  JsonObject? get attachments;

  LmsDiscussionLegacyPostDto._();

  factory LmsDiscussionLegacyPostDto([
    void updates(LmsDiscussionLegacyPostDtoBuilder b),
  ]) = _$LmsDiscussionLegacyPostDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsDiscussionLegacyPostDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsDiscussionLegacyPostDto> get serializer =>
      _$LmsDiscussionLegacyPostDtoSerializer();
}

class _$LmsDiscussionLegacyPostDtoSerializer
    implements PrimitiveSerializer<LmsDiscussionLegacyPostDto> {
  @override
  final Iterable<Type> types = const [
    LmsDiscussionLegacyPostDto,
    _$LmsDiscussionLegacyPostDto,
  ];

  @override
  final String wireName = r'LmsDiscussionLegacyPostDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsDiscussionLegacyPostDto object, {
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
    if (object.intentId != null) {
      yield r'intent_id';
      yield serializers.serialize(
        object.intentId,
        specifiedType: const FullType(String),
      );
    }
    if (object.attachments != null) {
      yield r'attachments';
      yield serializers.serialize(
        object.attachments,
        specifiedType: const FullType.nullable(JsonObject),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsDiscussionLegacyPostDto object, {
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
    required LmsDiscussionLegacyPostDtoBuilder result,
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
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'attachments':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(JsonObject),
                  )
                  as JsonObject?;
          if (valueDes == null) continue;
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
  LmsDiscussionLegacyPostDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsDiscussionLegacyPostDtoBuilder();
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
