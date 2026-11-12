//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_discussion_topic_draft_dto.g.dart';

/// LmsDiscussionTopicDraftDto
///
/// Properties:
/// * [intentId] - Durable intent id; a repeat returns the recorded result.
/// * [body] - Plain-text topic body.
@BuiltValue()
abstract class LmsDiscussionTopicDraftDto
    implements
        Built<LmsDiscussionTopicDraftDto, LmsDiscussionTopicDraftDtoBuilder> {
  /// Durable intent id; a repeat returns the recorded result.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Plain-text topic body.
  @BuiltValueField(wireName: r'body')
  String get body;

  LmsDiscussionTopicDraftDto._();

  factory LmsDiscussionTopicDraftDto([
    void updates(LmsDiscussionTopicDraftDtoBuilder b),
  ]) = _$LmsDiscussionTopicDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsDiscussionTopicDraftDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsDiscussionTopicDraftDto> get serializer =>
      _$LmsDiscussionTopicDraftDtoSerializer();
}

class _$LmsDiscussionTopicDraftDtoSerializer
    implements PrimitiveSerializer<LmsDiscussionTopicDraftDto> {
  @override
  final Iterable<Type> types = const [
    LmsDiscussionTopicDraftDto,
    _$LmsDiscussionTopicDraftDto,
  ];

  @override
  final String wireName = r'LmsDiscussionTopicDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsDiscussionTopicDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'body';
    yield serializers.serialize(
      object.body,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsDiscussionTopicDraftDto object, {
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
    required LmsDiscussionTopicDraftDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'body':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.body = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsDiscussionTopicDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsDiscussionTopicDraftDtoBuilder();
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
