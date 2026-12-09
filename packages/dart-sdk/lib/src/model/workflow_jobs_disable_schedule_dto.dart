//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'workflow_jobs_disable_schedule_dto.g.dart';

/// WorkflowJobsDisableScheduleDto
///
/// Properties:
/// * [intentId]
/// * [baseVersion]
/// * [reason]
@BuiltValue()
abstract class WorkflowJobsDisableScheduleDto
    implements
        Built<
          WorkflowJobsDisableScheduleDto,
          WorkflowJobsDisableScheduleDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  WorkflowJobsDisableScheduleDto._();

  factory WorkflowJobsDisableScheduleDto([
    void updates(WorkflowJobsDisableScheduleDtoBuilder b),
  ]) = _$WorkflowJobsDisableScheduleDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WorkflowJobsDisableScheduleDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WorkflowJobsDisableScheduleDto> get serializer =>
      _$WorkflowJobsDisableScheduleDtoSerializer();
}

class _$WorkflowJobsDisableScheduleDtoSerializer
    implements PrimitiveSerializer<WorkflowJobsDisableScheduleDto> {
  @override
  final Iterable<Type> types = const [
    WorkflowJobsDisableScheduleDto,
    _$WorkflowJobsDisableScheduleDto,
  ];

  @override
  final String wireName = r'WorkflowJobsDisableScheduleDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WorkflowJobsDisableScheduleDto object, {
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
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    WorkflowJobsDisableScheduleDto object, {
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
    required WorkflowJobsDisableScheduleDtoBuilder result,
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
  WorkflowJobsDisableScheduleDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WorkflowJobsDisableScheduleDtoBuilder();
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
