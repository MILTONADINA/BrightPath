//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_discussion_block_dto.g.dart';

/// LmsDiscussionBlockDto
///
/// Properties:
/// * [intentId] - Durable intent id; a repeat returns the recorded result.
/// * [baseVersion] - The object version the caller acted on.
/// * [reason] - Reason (minimum evidence).
/// * [evidenceRef] - Opaque reference to supporting evidence.
/// * [topicId] - The thread (topic) the block applies to.
@BuiltValue()
abstract class LmsDiscussionBlockDto
    implements Built<LmsDiscussionBlockDto, LmsDiscussionBlockDtoBuilder> {
  /// Durable intent id; a repeat returns the recorded result.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The object version the caller acted on.
  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  /// Reason (minimum evidence).
  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Opaque reference to supporting evidence.
  @BuiltValueField(wireName: r'evidence_ref')
  String? get evidenceRef;

  /// The thread (topic) the block applies to.
  @BuiltValueField(wireName: r'topic_id')
  String get topicId;

  LmsDiscussionBlockDto._();

  factory LmsDiscussionBlockDto([
    void updates(LmsDiscussionBlockDtoBuilder b),
  ]) = _$LmsDiscussionBlockDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsDiscussionBlockDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsDiscussionBlockDto> get serializer =>
      _$LmsDiscussionBlockDtoSerializer();
}

class _$LmsDiscussionBlockDtoSerializer
    implements PrimitiveSerializer<LmsDiscussionBlockDto> {
  @override
  final Iterable<Type> types = const [
    LmsDiscussionBlockDto,
    _$LmsDiscussionBlockDto,
  ];

  @override
  final String wireName = r'LmsDiscussionBlockDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsDiscussionBlockDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    if (object.evidenceRef != null) {
      yield r'evidence_ref';
      yield serializers.serialize(
        object.evidenceRef,
        specifiedType: const FullType(String),
      );
    }
    yield r'topic_id';
    yield serializers.serialize(
      object.topicId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsDiscussionBlockDto object, {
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
    required LmsDiscussionBlockDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        case r'evidence_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceRef = valueDes;
          break;
        case r'topic_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.topicId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsDiscussionBlockDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsDiscussionBlockDtoBuilder();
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
