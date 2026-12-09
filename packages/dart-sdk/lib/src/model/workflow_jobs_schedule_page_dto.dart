//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/workflow_jobs_schedule_policy_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'workflow_jobs_schedule_page_dto.g.dart';

/// WorkflowJobsSchedulePageDto
///
/// Properties:
/// * [items]
/// * [nextCursor]
@BuiltValue()
abstract class WorkflowJobsSchedulePageDto
    implements
        Built<WorkflowJobsSchedulePageDto, WorkflowJobsSchedulePageDtoBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<WorkflowJobsSchedulePolicyResponseDto> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  WorkflowJobsSchedulePageDto._();

  factory WorkflowJobsSchedulePageDto([
    void updates(WorkflowJobsSchedulePageDtoBuilder b),
  ]) = _$WorkflowJobsSchedulePageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WorkflowJobsSchedulePageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WorkflowJobsSchedulePageDto> get serializer =>
      _$WorkflowJobsSchedulePageDtoSerializer();
}

class _$WorkflowJobsSchedulePageDtoSerializer
    implements PrimitiveSerializer<WorkflowJobsSchedulePageDto> {
  @override
  final Iterable<Type> types = const [
    WorkflowJobsSchedulePageDto,
    _$WorkflowJobsSchedulePageDto,
  ];

  @override
  final String wireName = r'WorkflowJobsSchedulePageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WorkflowJobsSchedulePageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(WorkflowJobsSchedulePolicyResponseDto),
      ]),
    );
    if (object.nextCursor != null) {
      yield r'next_cursor';
      yield serializers.serialize(
        object.nextCursor,
        specifiedType: const FullType.nullable(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    WorkflowJobsSchedulePageDto object, {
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
    required WorkflowJobsSchedulePageDtoBuilder result,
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
                      FullType(WorkflowJobsSchedulePolicyResponseDto),
                    ]),
                  )
                  as BuiltList<WorkflowJobsSchedulePolicyResponseDto>;
          result.items.replace(valueDes);
          break;
        case r'next_cursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WorkflowJobsSchedulePageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WorkflowJobsSchedulePageDtoBuilder();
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
