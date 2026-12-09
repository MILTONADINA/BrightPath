//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'workflow_jobs_create_schedule_version_dto.g.dart';

/// WorkflowJobsCreateScheduleVersionDto
///
/// Properties:
/// * [intentId] - Client intent id (idempotency)
/// * [baseVersion] - Current version the change is based on (0 = none)
/// * [timezone] - IANA timezone
/// * [calendarRef] - School calendar reference
/// * [localTimes] - Local wall times HH:MM
/// * [weekdays] - ISO weekdays 1..7; empty = every day
/// * [gapRule]
/// * [repeatedHourRule]
/// * [misfireRule]
/// * [misfireGraceSeconds]
/// * [overlapRule]
/// * [maxWork]
/// * [fairnessRule]
/// * [tenantSharePercent]
/// * [starvationBoundSeconds]
/// * [targetQueue] - Catalogued queue a fire enqueues into
/// * [targetJobName] - Job name a fire enqueues
/// * [enabled]
/// * [effectiveAt] - Effective instant (>= now; default now)
/// * [reason]
@BuiltValue()
abstract class WorkflowJobsCreateScheduleVersionDto
    implements
        Built<
          WorkflowJobsCreateScheduleVersionDto,
          WorkflowJobsCreateScheduleVersionDtoBuilder
        > {
  /// Client intent id (idempotency)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Current version the change is based on (0 = none)
  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  /// IANA timezone
  @BuiltValueField(wireName: r'timezone')
  String get timezone;

  /// School calendar reference
  @BuiltValueField(wireName: r'calendar_ref')
  String? get calendarRef;

  /// Local wall times HH:MM
  @BuiltValueField(wireName: r'local_times')
  BuiltList<String> get localTimes;

  /// ISO weekdays 1..7; empty = every day
  @BuiltValueField(wireName: r'weekdays')
  BuiltList<num> get weekdays;

  @BuiltValueField(wireName: r'gap_rule')
  WorkflowJobsCreateScheduleVersionDtoGapRuleEnum get gapRule;
  // enum gapRuleEnum {  shift_forward,  skip,  };

  @BuiltValueField(wireName: r'repeated_hour_rule')
  WorkflowJobsCreateScheduleVersionDtoRepeatedHourRuleEnum get repeatedHourRule;
  // enum repeatedHourRuleEnum {  first,  second,  };

  @BuiltValueField(wireName: r'misfire_rule')
  WorkflowJobsCreateScheduleVersionDtoMisfireRuleEnum get misfireRule;
  // enum misfireRuleEnum {  skip_and_record,  catch_up_one,  };

  @BuiltValueField(wireName: r'misfire_grace_seconds')
  num get misfireGraceSeconds;

  @BuiltValueField(wireName: r'overlap_rule')
  WorkflowJobsCreateScheduleVersionDtoOverlapRuleEnum get overlapRule;
  // enum overlapRuleEnum {  forbid,  allow,  };

  @BuiltValueField(wireName: r'max_work')
  num get maxWork;

  @BuiltValueField(wireName: r'fairness_rule')
  WorkflowJobsCreateScheduleVersionDtoFairnessRuleEnum get fairnessRule;
  // enum fairnessRuleEnum {  none,  tenant_share,  };

  @BuiltValueField(wireName: r'tenant_share_percent')
  num? get tenantSharePercent;

  @BuiltValueField(wireName: r'starvation_bound_seconds')
  num? get starvationBoundSeconds;

  /// Catalogued queue a fire enqueues into
  @BuiltValueField(wireName: r'target_queue')
  String? get targetQueue;

  /// Job name a fire enqueues
  @BuiltValueField(wireName: r'target_job_name')
  String? get targetJobName;

  @BuiltValueField(wireName: r'enabled')
  bool get enabled;

  /// Effective instant (>= now; default now)
  @BuiltValueField(wireName: r'effective_at')
  DateTime? get effectiveAt;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  WorkflowJobsCreateScheduleVersionDto._();

  factory WorkflowJobsCreateScheduleVersionDto([
    void updates(WorkflowJobsCreateScheduleVersionDtoBuilder b),
  ]) = _$WorkflowJobsCreateScheduleVersionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WorkflowJobsCreateScheduleVersionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WorkflowJobsCreateScheduleVersionDto> get serializer =>
      _$WorkflowJobsCreateScheduleVersionDtoSerializer();
}

class _$WorkflowJobsCreateScheduleVersionDtoSerializer
    implements PrimitiveSerializer<WorkflowJobsCreateScheduleVersionDto> {
  @override
  final Iterable<Type> types = const [
    WorkflowJobsCreateScheduleVersionDto,
    _$WorkflowJobsCreateScheduleVersionDto,
  ];

  @override
  final String wireName = r'WorkflowJobsCreateScheduleVersionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WorkflowJobsCreateScheduleVersionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    yield r'timezone';
    yield serializers.serialize(
      object.timezone,
      specifiedType: const FullType(String),
    );
    if (object.calendarRef != null) {
      yield r'calendar_ref';
      yield serializers.serialize(
        object.calendarRef,
        specifiedType: const FullType(String),
      );
    }
    yield r'local_times';
    yield serializers.serialize(
      object.localTimes,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'weekdays';
    yield serializers.serialize(
      object.weekdays,
      specifiedType: const FullType(BuiltList, [FullType(num)]),
    );
    yield r'gap_rule';
    yield serializers.serialize(
      object.gapRule,
      specifiedType: const FullType(
        WorkflowJobsCreateScheduleVersionDtoGapRuleEnum,
      ),
    );
    yield r'repeated_hour_rule';
    yield serializers.serialize(
      object.repeatedHourRule,
      specifiedType: const FullType(
        WorkflowJobsCreateScheduleVersionDtoRepeatedHourRuleEnum,
      ),
    );
    yield r'misfire_rule';
    yield serializers.serialize(
      object.misfireRule,
      specifiedType: const FullType(
        WorkflowJobsCreateScheduleVersionDtoMisfireRuleEnum,
      ),
    );
    yield r'misfire_grace_seconds';
    yield serializers.serialize(
      object.misfireGraceSeconds,
      specifiedType: const FullType(num),
    );
    yield r'overlap_rule';
    yield serializers.serialize(
      object.overlapRule,
      specifiedType: const FullType(
        WorkflowJobsCreateScheduleVersionDtoOverlapRuleEnum,
      ),
    );
    yield r'max_work';
    yield serializers.serialize(
      object.maxWork,
      specifiedType: const FullType(num),
    );
    yield r'fairness_rule';
    yield serializers.serialize(
      object.fairnessRule,
      specifiedType: const FullType(
        WorkflowJobsCreateScheduleVersionDtoFairnessRuleEnum,
      ),
    );
    if (object.tenantSharePercent != null) {
      yield r'tenant_share_percent';
      yield serializers.serialize(
        object.tenantSharePercent,
        specifiedType: const FullType(num),
      );
    }
    if (object.starvationBoundSeconds != null) {
      yield r'starvation_bound_seconds';
      yield serializers.serialize(
        object.starvationBoundSeconds,
        specifiedType: const FullType(num),
      );
    }
    if (object.targetQueue != null) {
      yield r'target_queue';
      yield serializers.serialize(
        object.targetQueue,
        specifiedType: const FullType(String),
      );
    }
    if (object.targetJobName != null) {
      yield r'target_job_name';
      yield serializers.serialize(
        object.targetJobName,
        specifiedType: const FullType(String),
      );
    }
    yield r'enabled';
    yield serializers.serialize(
      object.enabled,
      specifiedType: const FullType(bool),
    );
    if (object.effectiveAt != null) {
      yield r'effective_at';
      yield serializers.serialize(
        object.effectiveAt,
        specifiedType: const FullType(DateTime),
      );
    }
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    WorkflowJobsCreateScheduleVersionDto object, {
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
    required WorkflowJobsCreateScheduleVersionDtoBuilder result,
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
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
          break;
        case r'timezone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.timezone = valueDes;
          break;
        case r'calendar_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.calendarRef = valueDes;
          break;
        case r'local_times':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.localTimes.replace(valueDes);
          break;
        case r'weekdays':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [FullType(num)]),
                  )
                  as BuiltList<num>;
          result.weekdays.replace(valueDes);
          break;
        case r'gap_rule':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      WorkflowJobsCreateScheduleVersionDtoGapRuleEnum,
                    ),
                  )
                  as WorkflowJobsCreateScheduleVersionDtoGapRuleEnum;
          result.gapRule = valueDes;
          break;
        case r'repeated_hour_rule':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      WorkflowJobsCreateScheduleVersionDtoRepeatedHourRuleEnum,
                    ),
                  )
                  as WorkflowJobsCreateScheduleVersionDtoRepeatedHourRuleEnum;
          result.repeatedHourRule = valueDes;
          break;
        case r'misfire_rule':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      WorkflowJobsCreateScheduleVersionDtoMisfireRuleEnum,
                    ),
                  )
                  as WorkflowJobsCreateScheduleVersionDtoMisfireRuleEnum;
          result.misfireRule = valueDes;
          break;
        case r'misfire_grace_seconds':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.misfireGraceSeconds = valueDes;
          break;
        case r'overlap_rule':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      WorkflowJobsCreateScheduleVersionDtoOverlapRuleEnum,
                    ),
                  )
                  as WorkflowJobsCreateScheduleVersionDtoOverlapRuleEnum;
          result.overlapRule = valueDes;
          break;
        case r'max_work':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.maxWork = valueDes;
          break;
        case r'fairness_rule':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      WorkflowJobsCreateScheduleVersionDtoFairnessRuleEnum,
                    ),
                  )
                  as WorkflowJobsCreateScheduleVersionDtoFairnessRuleEnum;
          result.fairnessRule = valueDes;
          break;
        case r'tenant_share_percent':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.tenantSharePercent = valueDes;
          break;
        case r'starvation_bound_seconds':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.starvationBoundSeconds = valueDes;
          break;
        case r'target_queue':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.targetQueue = valueDes;
          break;
        case r'target_job_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.targetJobName = valueDes;
          break;
        case r'enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.enabled = valueDes;
          break;
        case r'effective_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.effectiveAt = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WorkflowJobsCreateScheduleVersionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WorkflowJobsCreateScheduleVersionDtoBuilder();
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

class WorkflowJobsCreateScheduleVersionDtoGapRuleEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'shift_forward')
  static const WorkflowJobsCreateScheduleVersionDtoGapRuleEnum shiftForward =
      _$workflowJobsCreateScheduleVersionDtoGapRuleEnum_shiftForward;
  @BuiltValueEnumConst(wireName: r'skip')
  static const WorkflowJobsCreateScheduleVersionDtoGapRuleEnum skip =
      _$workflowJobsCreateScheduleVersionDtoGapRuleEnum_skip;

  static Serializer<WorkflowJobsCreateScheduleVersionDtoGapRuleEnum>
  get serializer => _$workflowJobsCreateScheduleVersionDtoGapRuleEnumSerializer;

  const WorkflowJobsCreateScheduleVersionDtoGapRuleEnum._(String name)
    : super(name);

  static BuiltSet<WorkflowJobsCreateScheduleVersionDtoGapRuleEnum> get values =>
      _$workflowJobsCreateScheduleVersionDtoGapRuleEnumValues;
  static WorkflowJobsCreateScheduleVersionDtoGapRuleEnum valueOf(String name) =>
      _$workflowJobsCreateScheduleVersionDtoGapRuleEnumValueOf(name);
}

class WorkflowJobsCreateScheduleVersionDtoRepeatedHourRuleEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'first')
  static const WorkflowJobsCreateScheduleVersionDtoRepeatedHourRuleEnum first =
      _$workflowJobsCreateScheduleVersionDtoRepeatedHourRuleEnum_first;
  @BuiltValueEnumConst(wireName: r'second')
  static const WorkflowJobsCreateScheduleVersionDtoRepeatedHourRuleEnum second =
      _$workflowJobsCreateScheduleVersionDtoRepeatedHourRuleEnum_second;

  static Serializer<WorkflowJobsCreateScheduleVersionDtoRepeatedHourRuleEnum>
  get serializer =>
      _$workflowJobsCreateScheduleVersionDtoRepeatedHourRuleEnumSerializer;

  const WorkflowJobsCreateScheduleVersionDtoRepeatedHourRuleEnum._(String name)
    : super(name);

  static BuiltSet<WorkflowJobsCreateScheduleVersionDtoRepeatedHourRuleEnum>
  get values =>
      _$workflowJobsCreateScheduleVersionDtoRepeatedHourRuleEnumValues;
  static WorkflowJobsCreateScheduleVersionDtoRepeatedHourRuleEnum valueOf(
    String name,
  ) => _$workflowJobsCreateScheduleVersionDtoRepeatedHourRuleEnumValueOf(name);
}

class WorkflowJobsCreateScheduleVersionDtoMisfireRuleEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'skip_and_record')
  static const WorkflowJobsCreateScheduleVersionDtoMisfireRuleEnum
  skipAndRecord =
      _$workflowJobsCreateScheduleVersionDtoMisfireRuleEnum_skipAndRecord;
  @BuiltValueEnumConst(wireName: r'catch_up_one')
  static const WorkflowJobsCreateScheduleVersionDtoMisfireRuleEnum catchUpOne =
      _$workflowJobsCreateScheduleVersionDtoMisfireRuleEnum_catchUpOne;

  static Serializer<WorkflowJobsCreateScheduleVersionDtoMisfireRuleEnum>
  get serializer =>
      _$workflowJobsCreateScheduleVersionDtoMisfireRuleEnumSerializer;

  const WorkflowJobsCreateScheduleVersionDtoMisfireRuleEnum._(String name)
    : super(name);

  static BuiltSet<WorkflowJobsCreateScheduleVersionDtoMisfireRuleEnum>
  get values => _$workflowJobsCreateScheduleVersionDtoMisfireRuleEnumValues;
  static WorkflowJobsCreateScheduleVersionDtoMisfireRuleEnum valueOf(
    String name,
  ) => _$workflowJobsCreateScheduleVersionDtoMisfireRuleEnumValueOf(name);
}

class WorkflowJobsCreateScheduleVersionDtoOverlapRuleEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'forbid')
  static const WorkflowJobsCreateScheduleVersionDtoOverlapRuleEnum forbid =
      _$workflowJobsCreateScheduleVersionDtoOverlapRuleEnum_forbid;
  @BuiltValueEnumConst(wireName: r'allow')
  static const WorkflowJobsCreateScheduleVersionDtoOverlapRuleEnum allow =
      _$workflowJobsCreateScheduleVersionDtoOverlapRuleEnum_allow;

  static Serializer<WorkflowJobsCreateScheduleVersionDtoOverlapRuleEnum>
  get serializer =>
      _$workflowJobsCreateScheduleVersionDtoOverlapRuleEnumSerializer;

  const WorkflowJobsCreateScheduleVersionDtoOverlapRuleEnum._(String name)
    : super(name);

  static BuiltSet<WorkflowJobsCreateScheduleVersionDtoOverlapRuleEnum>
  get values => _$workflowJobsCreateScheduleVersionDtoOverlapRuleEnumValues;
  static WorkflowJobsCreateScheduleVersionDtoOverlapRuleEnum valueOf(
    String name,
  ) => _$workflowJobsCreateScheduleVersionDtoOverlapRuleEnumValueOf(name);
}

class WorkflowJobsCreateScheduleVersionDtoFairnessRuleEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'none')
  static const WorkflowJobsCreateScheduleVersionDtoFairnessRuleEnum none =
      _$workflowJobsCreateScheduleVersionDtoFairnessRuleEnum_none;
  @BuiltValueEnumConst(wireName: r'tenant_share')
  static const WorkflowJobsCreateScheduleVersionDtoFairnessRuleEnum
  tenantShare =
      _$workflowJobsCreateScheduleVersionDtoFairnessRuleEnum_tenantShare;

  static Serializer<WorkflowJobsCreateScheduleVersionDtoFairnessRuleEnum>
  get serializer =>
      _$workflowJobsCreateScheduleVersionDtoFairnessRuleEnumSerializer;

  const WorkflowJobsCreateScheduleVersionDtoFairnessRuleEnum._(String name)
    : super(name);

  static BuiltSet<WorkflowJobsCreateScheduleVersionDtoFairnessRuleEnum>
  get values => _$workflowJobsCreateScheduleVersionDtoFairnessRuleEnumValues;
  static WorkflowJobsCreateScheduleVersionDtoFairnessRuleEnum valueOf(
    String name,
  ) => _$workflowJobsCreateScheduleVersionDtoFairnessRuleEnumValueOf(name);
}
