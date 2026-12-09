//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/learner_membership_batch_item_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'learner_membership_batch_dto.g.dart';

/// LearnerMembershipBatchDto
///
/// Properties:
/// * [items]
/// * [intentId]
@BuiltValue()
abstract class LearnerMembershipBatchDto
    implements
        Built<LearnerMembershipBatchDto, LearnerMembershipBatchDtoBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<LearnerMembershipBatchItemDto> get items;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  LearnerMembershipBatchDto._();

  factory LearnerMembershipBatchDto([
    void updates(LearnerMembershipBatchDtoBuilder b),
  ]) = _$LearnerMembershipBatchDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LearnerMembershipBatchDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LearnerMembershipBatchDto> get serializer =>
      _$LearnerMembershipBatchDtoSerializer();
}

class _$LearnerMembershipBatchDtoSerializer
    implements PrimitiveSerializer<LearnerMembershipBatchDto> {
  @override
  final Iterable<Type> types = const [
    LearnerMembershipBatchDto,
    _$LearnerMembershipBatchDto,
  ];

  @override
  final String wireName = r'LearnerMembershipBatchDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LearnerMembershipBatchDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(LearnerMembershipBatchItemDto),
      ]),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LearnerMembershipBatchDto object, {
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
    required LearnerMembershipBatchDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(LearnerMembershipBatchItemDto),
                    ]),
                  )
                  as BuiltList<LearnerMembershipBatchItemDto>;
          result.items.replace(valueDes);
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
  LearnerMembershipBatchDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LearnerMembershipBatchDtoBuilder();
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
