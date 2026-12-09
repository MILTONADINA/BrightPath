//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'learner_membership_batch_item_dto.g.dart';

/// LearnerMembershipBatchItemDto
///
/// Properties:
/// * [decisionId] - Approved decision (apply_mode=batch) of this school
/// * [itemIntentId] - Stable per-item intent id, reused on resume
@BuiltValue()
abstract class LearnerMembershipBatchItemDto
    implements
        Built<
          LearnerMembershipBatchItemDto,
          LearnerMembershipBatchItemDtoBuilder
        > {
  /// Approved decision (apply_mode=batch) of this school
  @BuiltValueField(wireName: r'decision_id')
  String get decisionId;

  /// Stable per-item intent id, reused on resume
  @BuiltValueField(wireName: r'item_intent_id')
  String get itemIntentId;

  LearnerMembershipBatchItemDto._();

  factory LearnerMembershipBatchItemDto([
    void updates(LearnerMembershipBatchItemDtoBuilder b),
  ]) = _$LearnerMembershipBatchItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LearnerMembershipBatchItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LearnerMembershipBatchItemDto> get serializer =>
      _$LearnerMembershipBatchItemDtoSerializer();
}

class _$LearnerMembershipBatchItemDtoSerializer
    implements PrimitiveSerializer<LearnerMembershipBatchItemDto> {
  @override
  final Iterable<Type> types = const [
    LearnerMembershipBatchItemDto,
    _$LearnerMembershipBatchItemDto,
  ];

  @override
  final String wireName = r'LearnerMembershipBatchItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LearnerMembershipBatchItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'decision_id';
    yield serializers.serialize(
      object.decisionId,
      specifiedType: const FullType(String),
    );
    yield r'item_intent_id';
    yield serializers.serialize(
      object.itemIntentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LearnerMembershipBatchItemDto object, {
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
    required LearnerMembershipBatchItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'decision_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.decisionId = valueDes;
          break;
        case r'item_intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.itemIntentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LearnerMembershipBatchItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LearnerMembershipBatchItemDtoBuilder();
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
