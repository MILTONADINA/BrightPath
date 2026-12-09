//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_discussion_retention_execute_dto.g.dart';

/// LmsDiscussionRetentionExecuteDto
///
/// Properties:
/// * [intentId] - Durable intent id; a repeat returns the recorded result.
@BuiltValue()
abstract class LmsDiscussionRetentionExecuteDto
    implements
        Built<
          LmsDiscussionRetentionExecuteDto,
          LmsDiscussionRetentionExecuteDtoBuilder
        > {
  /// Durable intent id; a repeat returns the recorded result.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  LmsDiscussionRetentionExecuteDto._();

  factory LmsDiscussionRetentionExecuteDto([
    void updates(LmsDiscussionRetentionExecuteDtoBuilder b),
  ]) = _$LmsDiscussionRetentionExecuteDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsDiscussionRetentionExecuteDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsDiscussionRetentionExecuteDto> get serializer =>
      _$LmsDiscussionRetentionExecuteDtoSerializer();
}

class _$LmsDiscussionRetentionExecuteDtoSerializer
    implements PrimitiveSerializer<LmsDiscussionRetentionExecuteDto> {
  @override
  final Iterable<Type> types = const [
    LmsDiscussionRetentionExecuteDto,
    _$LmsDiscussionRetentionExecuteDto,
  ];

  @override
  final String wireName = r'LmsDiscussionRetentionExecuteDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsDiscussionRetentionExecuteDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsDiscussionRetentionExecuteDto object, {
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
    required LmsDiscussionRetentionExecuteDtoBuilder result,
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsDiscussionRetentionExecuteDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsDiscussionRetentionExecuteDtoBuilder();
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
