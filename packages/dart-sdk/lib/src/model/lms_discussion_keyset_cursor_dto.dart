//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_discussion_keyset_cursor_dto.g.dart';

/// LmsDiscussionKeysetCursorDto
///
/// Properties:
/// * [afterCreatedAt]
/// * [afterId]
@BuiltValue()
abstract class LmsDiscussionKeysetCursorDto
    implements
        Built<
          LmsDiscussionKeysetCursorDto,
          LmsDiscussionKeysetCursorDtoBuilder
        > {
  @BuiltValueField(wireName: r'after_created_at')
  DateTime get afterCreatedAt;

  @BuiltValueField(wireName: r'after_id')
  String get afterId;

  LmsDiscussionKeysetCursorDto._();

  factory LmsDiscussionKeysetCursorDto([
    void updates(LmsDiscussionKeysetCursorDtoBuilder b),
  ]) = _$LmsDiscussionKeysetCursorDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsDiscussionKeysetCursorDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsDiscussionKeysetCursorDto> get serializer =>
      _$LmsDiscussionKeysetCursorDtoSerializer();
}

class _$LmsDiscussionKeysetCursorDtoSerializer
    implements PrimitiveSerializer<LmsDiscussionKeysetCursorDto> {
  @override
  final Iterable<Type> types = const [
    LmsDiscussionKeysetCursorDto,
    _$LmsDiscussionKeysetCursorDto,
  ];

  @override
  final String wireName = r'LmsDiscussionKeysetCursorDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsDiscussionKeysetCursorDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'after_created_at';
    yield serializers.serialize(
      object.afterCreatedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'after_id';
    yield serializers.serialize(
      object.afterId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsDiscussionKeysetCursorDto object, {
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
    required LmsDiscussionKeysetCursorDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'after_created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.afterCreatedAt = valueDes;
          break;
        case r'after_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.afterId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsDiscussionKeysetCursorDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsDiscussionKeysetCursorDtoBuilder();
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
