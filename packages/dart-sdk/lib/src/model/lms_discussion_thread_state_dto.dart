//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_discussion_thread_state_dto.g.dart';

/// LmsDiscussionThreadStateDto
///
/// Properties:
/// * [locked]
/// * [version] - Topic version (lock/reopen base).
@BuiltValue()
abstract class LmsDiscussionThreadStateDto
    implements
        Built<LmsDiscussionThreadStateDto, LmsDiscussionThreadStateDtoBuilder> {
  @BuiltValueField(wireName: r'locked')
  bool get locked;

  /// Topic version (lock/reopen base).
  @BuiltValueField(wireName: r'version')
  num get version;

  LmsDiscussionThreadStateDto._();

  factory LmsDiscussionThreadStateDto([
    void updates(LmsDiscussionThreadStateDtoBuilder b),
  ]) = _$LmsDiscussionThreadStateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsDiscussionThreadStateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsDiscussionThreadStateDto> get serializer =>
      _$LmsDiscussionThreadStateDtoSerializer();
}

class _$LmsDiscussionThreadStateDtoSerializer
    implements PrimitiveSerializer<LmsDiscussionThreadStateDto> {
  @override
  final Iterable<Type> types = const [
    LmsDiscussionThreadStateDto,
    _$LmsDiscussionThreadStateDto,
  ];

  @override
  final String wireName = r'LmsDiscussionThreadStateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsDiscussionThreadStateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'locked';
    yield serializers.serialize(
      object.locked,
      specifiedType: const FullType(bool),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsDiscussionThreadStateDto object, {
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
    required LmsDiscussionThreadStateDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'locked':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.locked = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsDiscussionThreadStateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsDiscussionThreadStateDtoBuilder();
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
