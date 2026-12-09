//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'timetable_version_policy_dto.g.dart';

/// TimetableVersionPolicyDto
///
/// Properties:
/// * [intentId]
/// * [allocationModel]
/// * [collisionRule]
/// * [marginBeforeMin]
/// * [marginAfterMin]
/// * [noticeMinutes]
/// * [custodyMinutes]
/// * [accommodationVersion]
/// * [maxSlotsPerVersion]
/// * [maxSlotsPerRequest]
@BuiltValue()
abstract class TimetableVersionPolicyDto
    implements
        Built<TimetableVersionPolicyDto, TimetableVersionPolicyDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'allocation_model')
  TimetableVersionPolicyDtoAllocationModelEnum get allocationModel;
  // enum allocationModelEnum {  personal_registration,  fixed_cohort,  };

  @BuiltValueField(wireName: r'collision_rule')
  TimetableVersionPolicyDtoCollisionRuleEnum get collisionRule;
  // enum collisionRuleEnum {  reject,  exception_allowed,  };

  @BuiltValueField(wireName: r'margin_before_min')
  num get marginBeforeMin;

  @BuiltValueField(wireName: r'margin_after_min')
  num get marginAfterMin;

  @BuiltValueField(wireName: r'notice_minutes')
  num get noticeMinutes;

  @BuiltValueField(wireName: r'custody_minutes')
  num get custodyMinutes;

  @BuiltValueField(wireName: r'accommodation_version')
  num get accommodationVersion;

  @BuiltValueField(wireName: r'max_slots_per_version')
  num get maxSlotsPerVersion;

  @BuiltValueField(wireName: r'max_slots_per_request')
  num get maxSlotsPerRequest;

  TimetableVersionPolicyDto._();

  factory TimetableVersionPolicyDto([
    void updates(TimetableVersionPolicyDtoBuilder b),
  ]) = _$TimetableVersionPolicyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TimetableVersionPolicyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TimetableVersionPolicyDto> get serializer =>
      _$TimetableVersionPolicyDtoSerializer();
}

class _$TimetableVersionPolicyDtoSerializer
    implements PrimitiveSerializer<TimetableVersionPolicyDto> {
  @override
  final Iterable<Type> types = const [
    TimetableVersionPolicyDto,
    _$TimetableVersionPolicyDto,
  ];

  @override
  final String wireName = r'TimetableVersionPolicyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TimetableVersionPolicyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'allocation_model';
    yield serializers.serialize(
      object.allocationModel,
      specifiedType: const FullType(
        TimetableVersionPolicyDtoAllocationModelEnum,
      ),
    );
    yield r'collision_rule';
    yield serializers.serialize(
      object.collisionRule,
      specifiedType: const FullType(TimetableVersionPolicyDtoCollisionRuleEnum),
    );
    yield r'margin_before_min';
    yield serializers.serialize(
      object.marginBeforeMin,
      specifiedType: const FullType(num),
    );
    yield r'margin_after_min';
    yield serializers.serialize(
      object.marginAfterMin,
      specifiedType: const FullType(num),
    );
    yield r'notice_minutes';
    yield serializers.serialize(
      object.noticeMinutes,
      specifiedType: const FullType(num),
    );
    yield r'custody_minutes';
    yield serializers.serialize(
      object.custodyMinutes,
      specifiedType: const FullType(num),
    );
    yield r'accommodation_version';
    yield serializers.serialize(
      object.accommodationVersion,
      specifiedType: const FullType(num),
    );
    yield r'max_slots_per_version';
    yield serializers.serialize(
      object.maxSlotsPerVersion,
      specifiedType: const FullType(num),
    );
    yield r'max_slots_per_request';
    yield serializers.serialize(
      object.maxSlotsPerRequest,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TimetableVersionPolicyDto object, {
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
    required TimetableVersionPolicyDtoBuilder result,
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
        case r'allocation_model':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TimetableVersionPolicyDtoAllocationModelEnum,
                    ),
                  )
                  as TimetableVersionPolicyDtoAllocationModelEnum;
          result.allocationModel = valueDes;
          break;
        case r'collision_rule':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TimetableVersionPolicyDtoCollisionRuleEnum,
                    ),
                  )
                  as TimetableVersionPolicyDtoCollisionRuleEnum;
          result.collisionRule = valueDes;
          break;
        case r'margin_before_min':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.marginBeforeMin = valueDes;
          break;
        case r'margin_after_min':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.marginAfterMin = valueDes;
          break;
        case r'notice_minutes':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.noticeMinutes = valueDes;
          break;
        case r'custody_minutes':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.custodyMinutes = valueDes;
          break;
        case r'accommodation_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.accommodationVersion = valueDes;
          break;
        case r'max_slots_per_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.maxSlotsPerVersion = valueDes;
          break;
        case r'max_slots_per_request':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.maxSlotsPerRequest = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TimetableVersionPolicyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TimetableVersionPolicyDtoBuilder();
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

class TimetableVersionPolicyDtoAllocationModelEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'personal_registration')
  static const TimetableVersionPolicyDtoAllocationModelEnum
  personalRegistration =
      _$timetableVersionPolicyDtoAllocationModelEnum_personalRegistration;
  @BuiltValueEnumConst(wireName: r'fixed_cohort')
  static const TimetableVersionPolicyDtoAllocationModelEnum fixedCohort =
      _$timetableVersionPolicyDtoAllocationModelEnum_fixedCohort;

  static Serializer<TimetableVersionPolicyDtoAllocationModelEnum>
  get serializer => _$timetableVersionPolicyDtoAllocationModelEnumSerializer;

  const TimetableVersionPolicyDtoAllocationModelEnum._(String name)
    : super(name);

  static BuiltSet<TimetableVersionPolicyDtoAllocationModelEnum> get values =>
      _$timetableVersionPolicyDtoAllocationModelEnumValues;
  static TimetableVersionPolicyDtoAllocationModelEnum valueOf(String name) =>
      _$timetableVersionPolicyDtoAllocationModelEnumValueOf(name);
}

class TimetableVersionPolicyDtoCollisionRuleEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'reject')
  static const TimetableVersionPolicyDtoCollisionRuleEnum reject =
      _$timetableVersionPolicyDtoCollisionRuleEnum_reject;
  @BuiltValueEnumConst(wireName: r'exception_allowed')
  static const TimetableVersionPolicyDtoCollisionRuleEnum exceptionAllowed =
      _$timetableVersionPolicyDtoCollisionRuleEnum_exceptionAllowed;

  static Serializer<TimetableVersionPolicyDtoCollisionRuleEnum>
  get serializer => _$timetableVersionPolicyDtoCollisionRuleEnumSerializer;

  const TimetableVersionPolicyDtoCollisionRuleEnum._(String name) : super(name);

  static BuiltSet<TimetableVersionPolicyDtoCollisionRuleEnum> get values =>
      _$timetableVersionPolicyDtoCollisionRuleEnumValues;
  static TimetableVersionPolicyDtoCollisionRuleEnum valueOf(String name) =>
      _$timetableVersionPolicyDtoCollisionRuleEnumValueOf(name);
}
