//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'learner_membership_batch_summary_dto.g.dart';

/// LearnerMembershipBatchSummaryDto
///
/// Properties:
/// * [id]
/// * [status]
/// * [itemCount]
/// * [createdAt]
@BuiltValue()
abstract class LearnerMembershipBatchSummaryDto
    implements
        Built<
          LearnerMembershipBatchSummaryDto,
          LearnerMembershipBatchSummaryDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'status')
  LearnerMembershipBatchSummaryDtoStatusEnum get status;
  // enum statusEnum {  interrupted,  completed,  completed_with_failures,  };

  @BuiltValueField(wireName: r'item_count')
  num get itemCount;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  LearnerMembershipBatchSummaryDto._();

  factory LearnerMembershipBatchSummaryDto([
    void updates(LearnerMembershipBatchSummaryDtoBuilder b),
  ]) = _$LearnerMembershipBatchSummaryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LearnerMembershipBatchSummaryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LearnerMembershipBatchSummaryDto> get serializer =>
      _$LearnerMembershipBatchSummaryDtoSerializer();
}

class _$LearnerMembershipBatchSummaryDtoSerializer
    implements PrimitiveSerializer<LearnerMembershipBatchSummaryDto> {
  @override
  final Iterable<Type> types = const [
    LearnerMembershipBatchSummaryDto,
    _$LearnerMembershipBatchSummaryDto,
  ];

  @override
  final String wireName = r'LearnerMembershipBatchSummaryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LearnerMembershipBatchSummaryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(LearnerMembershipBatchSummaryDtoStatusEnum),
    );
    yield r'item_count';
    yield serializers.serialize(
      object.itemCount,
      specifiedType: const FullType(num),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LearnerMembershipBatchSummaryDto object, {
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
    required LearnerMembershipBatchSummaryDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LearnerMembershipBatchSummaryDtoStatusEnum,
                    ),
                  )
                  as LearnerMembershipBatchSummaryDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'item_count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.itemCount = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LearnerMembershipBatchSummaryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LearnerMembershipBatchSummaryDtoBuilder();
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

class LearnerMembershipBatchSummaryDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'interrupted')
  static const LearnerMembershipBatchSummaryDtoStatusEnum interrupted =
      _$learnerMembershipBatchSummaryDtoStatusEnum_interrupted;
  @BuiltValueEnumConst(wireName: r'completed')
  static const LearnerMembershipBatchSummaryDtoStatusEnum completed =
      _$learnerMembershipBatchSummaryDtoStatusEnum_completed;
  @BuiltValueEnumConst(wireName: r'completed_with_failures')
  static const LearnerMembershipBatchSummaryDtoStatusEnum
  completedWithFailures =
      _$learnerMembershipBatchSummaryDtoStatusEnum_completedWithFailures;

  static Serializer<LearnerMembershipBatchSummaryDtoStatusEnum>
  get serializer => _$learnerMembershipBatchSummaryDtoStatusEnumSerializer;

  const LearnerMembershipBatchSummaryDtoStatusEnum._(String name) : super(name);

  static BuiltSet<LearnerMembershipBatchSummaryDtoStatusEnum> get values =>
      _$learnerMembershipBatchSummaryDtoStatusEnumValues;
  static LearnerMembershipBatchSummaryDtoStatusEnum valueOf(String name) =>
      _$learnerMembershipBatchSummaryDtoStatusEnumValueOf(name);
}
