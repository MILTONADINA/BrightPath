//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'timetable_version_policy_view_dto.g.dart';

/// TimetableVersionPolicyViewDto
///
/// Properties:
/// * [id]
/// * [versionNo]
/// * [allocationModel]
/// * [collisionRule]
/// * [marginBeforeMin]
/// * [marginAfterMin]
/// * [noticeMinutes]
/// * [custodyMinutes]
/// * [accommodationVersion]
/// * [maxSlotsPerVersion]
/// * [maxSlotsPerRequest]
/// * [createdAt]
@BuiltValue()
abstract class TimetableVersionPolicyViewDto
    implements
        Built<
          TimetableVersionPolicyViewDto,
          TimetableVersionPolicyViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  @BuiltValueField(wireName: r'allocation_model')
  TimetableVersionPolicyViewDtoAllocationModelEnum get allocationModel;
  // enum allocationModelEnum {  personal_registration,  fixed_cohort,  };

  @BuiltValueField(wireName: r'collision_rule')
  TimetableVersionPolicyViewDtoCollisionRuleEnum get collisionRule;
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

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  TimetableVersionPolicyViewDto._();

  factory TimetableVersionPolicyViewDto([
    void updates(TimetableVersionPolicyViewDtoBuilder b),
  ]) = _$TimetableVersionPolicyViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TimetableVersionPolicyViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TimetableVersionPolicyViewDto> get serializer =>
      _$TimetableVersionPolicyViewDtoSerializer();
}

class _$TimetableVersionPolicyViewDtoSerializer
    implements PrimitiveSerializer<TimetableVersionPolicyViewDto> {
  @override
  final Iterable<Type> types = const [
    TimetableVersionPolicyViewDto,
    _$TimetableVersionPolicyViewDto,
  ];

  @override
  final String wireName = r'TimetableVersionPolicyViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TimetableVersionPolicyViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
    );
    yield r'allocation_model';
    yield serializers.serialize(
      object.allocationModel,
      specifiedType: const FullType(
        TimetableVersionPolicyViewDtoAllocationModelEnum,
      ),
    );
    yield r'collision_rule';
    yield serializers.serialize(
      object.collisionRule,
      specifiedType: const FullType(
        TimetableVersionPolicyViewDtoCollisionRuleEnum,
      ),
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
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TimetableVersionPolicyViewDto object, {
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
    required TimetableVersionPolicyViewDtoBuilder result,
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
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.versionNo = valueDes;
          break;
        case r'allocation_model':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TimetableVersionPolicyViewDtoAllocationModelEnum,
                    ),
                  )
                  as TimetableVersionPolicyViewDtoAllocationModelEnum;
          result.allocationModel = valueDes;
          break;
        case r'collision_rule':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TimetableVersionPolicyViewDtoCollisionRuleEnum,
                    ),
                  )
                  as TimetableVersionPolicyViewDtoCollisionRuleEnum;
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
  TimetableVersionPolicyViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TimetableVersionPolicyViewDtoBuilder();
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

class TimetableVersionPolicyViewDtoAllocationModelEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'personal_registration')
  static const TimetableVersionPolicyViewDtoAllocationModelEnum
  personalRegistration =
      _$timetableVersionPolicyViewDtoAllocationModelEnum_personalRegistration;
  @BuiltValueEnumConst(wireName: r'fixed_cohort')
  static const TimetableVersionPolicyViewDtoAllocationModelEnum fixedCohort =
      _$timetableVersionPolicyViewDtoAllocationModelEnum_fixedCohort;

  static Serializer<TimetableVersionPolicyViewDtoAllocationModelEnum>
  get serializer =>
      _$timetableVersionPolicyViewDtoAllocationModelEnumSerializer;

  const TimetableVersionPolicyViewDtoAllocationModelEnum._(String name)
    : super(name);

  static BuiltSet<TimetableVersionPolicyViewDtoAllocationModelEnum>
  get values => _$timetableVersionPolicyViewDtoAllocationModelEnumValues;
  static TimetableVersionPolicyViewDtoAllocationModelEnum valueOf(
    String name,
  ) => _$timetableVersionPolicyViewDtoAllocationModelEnumValueOf(name);
}

class TimetableVersionPolicyViewDtoCollisionRuleEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'reject')
  static const TimetableVersionPolicyViewDtoCollisionRuleEnum reject =
      _$timetableVersionPolicyViewDtoCollisionRuleEnum_reject;
  @BuiltValueEnumConst(wireName: r'exception_allowed')
  static const TimetableVersionPolicyViewDtoCollisionRuleEnum exceptionAllowed =
      _$timetableVersionPolicyViewDtoCollisionRuleEnum_exceptionAllowed;

  static Serializer<TimetableVersionPolicyViewDtoCollisionRuleEnum>
  get serializer => _$timetableVersionPolicyViewDtoCollisionRuleEnumSerializer;

  const TimetableVersionPolicyViewDtoCollisionRuleEnum._(String name)
    : super(name);

  static BuiltSet<TimetableVersionPolicyViewDtoCollisionRuleEnum> get values =>
      _$timetableVersionPolicyViewDtoCollisionRuleEnumValues;
  static TimetableVersionPolicyViewDtoCollisionRuleEnum valueOf(String name) =>
      _$timetableVersionPolicyViewDtoCollisionRuleEnumValueOf(name);
}
