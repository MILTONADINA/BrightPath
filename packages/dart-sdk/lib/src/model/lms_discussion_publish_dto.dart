//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_discussion_publish_dto.g.dart';

/// LmsDiscussionPublishDto
///
/// Properties:
/// * [intentId] - Durable intent id; a repeat returns the recorded result.
/// * [baseVersion]
@BuiltValue()
abstract class LmsDiscussionPublishDto
    implements Built<LmsDiscussionPublishDto, LmsDiscussionPublishDtoBuilder> {
  /// Durable intent id; a repeat returns the recorded result.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  LmsDiscussionPublishDto._();

  factory LmsDiscussionPublishDto([
    void updates(LmsDiscussionPublishDtoBuilder b),
  ]) = _$LmsDiscussionPublishDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsDiscussionPublishDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsDiscussionPublishDto> get serializer =>
      _$LmsDiscussionPublishDtoSerializer();
}

class _$LmsDiscussionPublishDtoSerializer
    implements PrimitiveSerializer<LmsDiscussionPublishDto> {
  @override
  final Iterable<Type> types = const [
    LmsDiscussionPublishDto,
    _$LmsDiscussionPublishDto,
  ];

  @override
  final String wireName = r'LmsDiscussionPublishDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsDiscussionPublishDto object, {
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
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsDiscussionPublishDto object, {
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
    required LmsDiscussionPublishDtoBuilder result,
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsDiscussionPublishDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsDiscussionPublishDtoBuilder();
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
