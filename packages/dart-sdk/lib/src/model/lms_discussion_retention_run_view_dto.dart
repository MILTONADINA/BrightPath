//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_discussion_retention_run_view_dto.g.dart';

/// LmsDiscussionRetentionRunViewDto
///
/// Properties:
/// * [planId]
/// * [completed]
/// * [excepted]
/// * [remaining]
@BuiltValue()
abstract class LmsDiscussionRetentionRunViewDto
    implements
        Built<
          LmsDiscussionRetentionRunViewDto,
          LmsDiscussionRetentionRunViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'plan_id')
  String get planId;

  @BuiltValueField(wireName: r'completed')
  int get completed;

  @BuiltValueField(wireName: r'excepted')
  int get excepted;

  @BuiltValueField(wireName: r'remaining')
  int get remaining;

  LmsDiscussionRetentionRunViewDto._();

  factory LmsDiscussionRetentionRunViewDto([
    void updates(LmsDiscussionRetentionRunViewDtoBuilder b),
  ]) = _$LmsDiscussionRetentionRunViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsDiscussionRetentionRunViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsDiscussionRetentionRunViewDto> get serializer =>
      _$LmsDiscussionRetentionRunViewDtoSerializer();
}

class _$LmsDiscussionRetentionRunViewDtoSerializer
    implements PrimitiveSerializer<LmsDiscussionRetentionRunViewDto> {
  @override
  final Iterable<Type> types = const [
    LmsDiscussionRetentionRunViewDto,
    _$LmsDiscussionRetentionRunViewDto,
  ];

  @override
  final String wireName = r'LmsDiscussionRetentionRunViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsDiscussionRetentionRunViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'plan_id';
    yield serializers.serialize(
      object.planId,
      specifiedType: const FullType(String),
    );
    yield r'completed';
    yield serializers.serialize(
      object.completed,
      specifiedType: const FullType(int),
    );
    yield r'excepted';
    yield serializers.serialize(
      object.excepted,
      specifiedType: const FullType(int),
    );
    yield r'remaining';
    yield serializers.serialize(
      object.remaining,
      specifiedType: const FullType(int),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsDiscussionRetentionRunViewDto object, {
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
    required LmsDiscussionRetentionRunViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'plan_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.planId = valueDes;
          break;
        case r'completed':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.completed = valueDes;
          break;
        case r'excepted':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.excepted = valueDes;
          break;
        case r'remaining':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.remaining = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsDiscussionRetentionRunViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsDiscussionRetentionRunViewDtoBuilder();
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
