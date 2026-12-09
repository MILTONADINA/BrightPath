//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'activity_participation_list_item_dto.g.dart';

/// ActivityParticipationListItemDto
///
/// Properties:
/// * [id]
/// * [activityId]
/// * [learnerId]
/// * [periodId]
/// * [status]
/// * [effectiveFrom]
/// * [effectiveTo]
/// * [createdAt]
@BuiltValue()
abstract class ActivityParticipationListItemDto
    implements
        Built<
          ActivityParticipationListItemDto,
          ActivityParticipationListItemDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'activity_id')
  String get activityId;

  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  @BuiltValueField(wireName: r'period_id')
  String get periodId;

  @BuiltValueField(wireName: r'status')
  ActivityParticipationListItemDtoStatusEnum get status;
  // enum statusEnum {  enrolled,  withdrawn,  };

  @BuiltValueField(wireName: r'effective_from')
  DateTime get effectiveFrom;

  @BuiltValueField(wireName: r'effective_to')
  DateTime? get effectiveTo;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  ActivityParticipationListItemDto._();

  factory ActivityParticipationListItemDto([
    void updates(ActivityParticipationListItemDtoBuilder b),
  ]) = _$ActivityParticipationListItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ActivityParticipationListItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ActivityParticipationListItemDto> get serializer =>
      _$ActivityParticipationListItemDtoSerializer();
}

class _$ActivityParticipationListItemDtoSerializer
    implements PrimitiveSerializer<ActivityParticipationListItemDto> {
  @override
  final Iterable<Type> types = const [
    ActivityParticipationListItemDto,
    _$ActivityParticipationListItemDto,
  ];

  @override
  final String wireName = r'ActivityParticipationListItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ActivityParticipationListItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'activity_id';
    yield serializers.serialize(
      object.activityId,
      specifiedType: const FullType(String),
    );
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
      specifiedType: const FullType(String),
    );
    yield r'period_id';
    yield serializers.serialize(
      object.periodId,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(ActivityParticipationListItemDtoStatusEnum),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(DateTime),
    );
    yield r'effective_to';
    yield object.effectiveTo == null
        ? null
        : serializers.serialize(
            object.effectiveTo,
            specifiedType: const FullType.nullable(DateTime),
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
    ActivityParticipationListItemDto object, {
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
    required ActivityParticipationListItemDtoBuilder result,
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
        case r'activity_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.activityId = valueDes;
          break;
        case r'learner_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerId = valueDes;
          break;
        case r'period_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.periodId = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ActivityParticipationListItemDtoStatusEnum,
                    ),
                  )
                  as ActivityParticipationListItemDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'effective_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.effectiveFrom = valueDes;
          break;
        case r'effective_to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.effectiveTo = valueDes;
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
  ActivityParticipationListItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ActivityParticipationListItemDtoBuilder();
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

class ActivityParticipationListItemDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'enrolled')
  static const ActivityParticipationListItemDtoStatusEnum enrolled =
      _$activityParticipationListItemDtoStatusEnum_enrolled;
  @BuiltValueEnumConst(wireName: r'withdrawn')
  static const ActivityParticipationListItemDtoStatusEnum withdrawn =
      _$activityParticipationListItemDtoStatusEnum_withdrawn;

  static Serializer<ActivityParticipationListItemDtoStatusEnum>
  get serializer => _$activityParticipationListItemDtoStatusEnumSerializer;

  const ActivityParticipationListItemDtoStatusEnum._(String name) : super(name);

  static BuiltSet<ActivityParticipationListItemDtoStatusEnum> get values =>
      _$activityParticipationListItemDtoStatusEnumValues;
  static ActivityParticipationListItemDtoStatusEnum valueOf(String name) =>
      _$activityParticipationListItemDtoStatusEnumValueOf(name);
}
