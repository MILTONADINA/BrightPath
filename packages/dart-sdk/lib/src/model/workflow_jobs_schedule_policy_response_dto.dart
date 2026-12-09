//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'workflow_jobs_schedule_policy_response_dto.g.dart';

/// WorkflowJobsSchedulePolicyResponseDto
///
/// Properties:
/// * [policyKey]
/// * [version]
/// * [timezone]
/// * [calendarRef]
/// * [localTimes]
/// * [weekdays]
/// * [gapRule]
/// * [repeatedHourRule]
/// * [misfireRule]
/// * [misfireGraceSeconds]
/// * [overlapRule]
/// * [maxWork]
/// * [fairnessRule]
/// * [tenantSharePercent]
/// * [starvationBoundSeconds]
/// * [enabled]
/// * [effectiveAt]
/// * [reason]
/// * [lastRunAt]
/// * [lastRunStatus]
@BuiltValue()
abstract class WorkflowJobsSchedulePolicyResponseDto
    implements
        Built<
          WorkflowJobsSchedulePolicyResponseDto,
          WorkflowJobsSchedulePolicyResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'policy_key')
  String get policyKey;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'timezone')
  String get timezone;

  @BuiltValueField(wireName: r'calendar_ref')
  String? get calendarRef;

  @BuiltValueField(wireName: r'local_times')
  BuiltList<String> get localTimes;

  @BuiltValueField(wireName: r'weekdays')
  BuiltList<num> get weekdays;

  @BuiltValueField(wireName: r'gap_rule')
  String get gapRule;

  @BuiltValueField(wireName: r'repeated_hour_rule')
  String get repeatedHourRule;

  @BuiltValueField(wireName: r'misfire_rule')
  String get misfireRule;

  @BuiltValueField(wireName: r'misfire_grace_seconds')
  num get misfireGraceSeconds;

  @BuiltValueField(wireName: r'overlap_rule')
  String get overlapRule;

  @BuiltValueField(wireName: r'max_work')
  num get maxWork;

  @BuiltValueField(wireName: r'fairness_rule')
  String get fairnessRule;

  @BuiltValueField(wireName: r'tenant_share_percent')
  JsonObject? get tenantSharePercent;

  @BuiltValueField(wireName: r'starvation_bound_seconds')
  JsonObject? get starvationBoundSeconds;

  @BuiltValueField(wireName: r'enabled')
  bool get enabled;

  @BuiltValueField(wireName: r'effective_at')
  DateTime get effectiveAt;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'last_run_at')
  JsonObject? get lastRunAt;

  @BuiltValueField(wireName: r'last_run_status')
  String? get lastRunStatus;

  WorkflowJobsSchedulePolicyResponseDto._();

  factory WorkflowJobsSchedulePolicyResponseDto([
    void updates(WorkflowJobsSchedulePolicyResponseDtoBuilder b),
  ]) = _$WorkflowJobsSchedulePolicyResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WorkflowJobsSchedulePolicyResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WorkflowJobsSchedulePolicyResponseDto> get serializer =>
      _$WorkflowJobsSchedulePolicyResponseDtoSerializer();
}

class _$WorkflowJobsSchedulePolicyResponseDtoSerializer
    implements PrimitiveSerializer<WorkflowJobsSchedulePolicyResponseDto> {
  @override
  final Iterable<Type> types = const [
    WorkflowJobsSchedulePolicyResponseDto,
    _$WorkflowJobsSchedulePolicyResponseDto,
  ];

  @override
  final String wireName = r'WorkflowJobsSchedulePolicyResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WorkflowJobsSchedulePolicyResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'policy_key';
    yield serializers.serialize(
      object.policyKey,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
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
        specifiedType: const FullType.nullable(String),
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
      specifiedType: const FullType(String),
    );
    yield r'repeated_hour_rule';
    yield serializers.serialize(
      object.repeatedHourRule,
      specifiedType: const FullType(String),
    );
    yield r'misfire_rule';
    yield serializers.serialize(
      object.misfireRule,
      specifiedType: const FullType(String),
    );
    yield r'misfire_grace_seconds';
    yield serializers.serialize(
      object.misfireGraceSeconds,
      specifiedType: const FullType(num),
    );
    yield r'overlap_rule';
    yield serializers.serialize(
      object.overlapRule,
      specifiedType: const FullType(String),
    );
    yield r'max_work';
    yield serializers.serialize(
      object.maxWork,
      specifiedType: const FullType(num),
    );
    yield r'fairness_rule';
    yield serializers.serialize(
      object.fairnessRule,
      specifiedType: const FullType(String),
    );
    if (object.tenantSharePercent != null) {
      yield r'tenant_share_percent';
      yield serializers.serialize(
        object.tenantSharePercent,
        specifiedType: const FullType.nullable(JsonObject),
      );
    }
    if (object.starvationBoundSeconds != null) {
      yield r'starvation_bound_seconds';
      yield serializers.serialize(
        object.starvationBoundSeconds,
        specifiedType: const FullType.nullable(JsonObject),
      );
    }
    yield r'enabled';
    yield serializers.serialize(
      object.enabled,
      specifiedType: const FullType(bool),
    );
    yield r'effective_at';
    yield serializers.serialize(
      object.effectiveAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    if (object.lastRunAt != null) {
      yield r'last_run_at';
      yield serializers.serialize(
        object.lastRunAt,
        specifiedType: const FullType.nullable(JsonObject),
      );
    }
    if (object.lastRunStatus != null) {
      yield r'last_run_status';
      yield serializers.serialize(
        object.lastRunStatus,
        specifiedType: const FullType.nullable(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    WorkflowJobsSchedulePolicyResponseDto object, {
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
    required WorkflowJobsSchedulePolicyResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'policy_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.policyKey = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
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
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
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
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.gapRule = valueDes;
          break;
        case r'repeated_hour_rule':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.repeatedHourRule = valueDes;
          break;
        case r'misfire_rule':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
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
                    specifiedType: const FullType(String),
                  )
                  as String;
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
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.fairnessRule = valueDes;
          break;
        case r'tenant_share_percent':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(JsonObject),
                  )
                  as JsonObject?;
          if (valueDes == null) continue;
          result.tenantSharePercent = valueDes;
          break;
        case r'starvation_bound_seconds':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(JsonObject),
                  )
                  as JsonObject?;
          if (valueDes == null) continue;
          result.starvationBoundSeconds = valueDes;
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
        case r'last_run_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(JsonObject),
                  )
                  as JsonObject?;
          if (valueDes == null) continue;
          result.lastRunAt = valueDes;
          break;
        case r'last_run_status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.lastRunStatus = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WorkflowJobsSchedulePolicyResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WorkflowJobsSchedulePolicyResponseDtoBuilder();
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
