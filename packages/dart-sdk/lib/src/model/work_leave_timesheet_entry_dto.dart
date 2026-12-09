//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'work_leave_timesheet_entry_dto.g.dart';

/// WorkLeaveTimesheetEntryDto
///
/// Properties:
/// * [workDate]
/// * [minutes]
/// * [observationIds]
/// * [leaveRequestId]
@BuiltValue()
abstract class WorkLeaveTimesheetEntryDto
    implements
        Built<WorkLeaveTimesheetEntryDto, WorkLeaveTimesheetEntryDtoBuilder> {
  @BuiltValueField(wireName: r'work_date')
  String get workDate;

  @BuiltValueField(wireName: r'minutes')
  num get minutes;

  @BuiltValueField(wireName: r'observation_ids')
  BuiltList<String> get observationIds;

  @BuiltValueField(wireName: r'leave_request_id')
  String? get leaveRequestId;

  WorkLeaveTimesheetEntryDto._();

  factory WorkLeaveTimesheetEntryDto([
    void updates(WorkLeaveTimesheetEntryDtoBuilder b),
  ]) = _$WorkLeaveTimesheetEntryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WorkLeaveTimesheetEntryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WorkLeaveTimesheetEntryDto> get serializer =>
      _$WorkLeaveTimesheetEntryDtoSerializer();
}

class _$WorkLeaveTimesheetEntryDtoSerializer
    implements PrimitiveSerializer<WorkLeaveTimesheetEntryDto> {
  @override
  final Iterable<Type> types = const [
    WorkLeaveTimesheetEntryDto,
    _$WorkLeaveTimesheetEntryDto,
  ];

  @override
  final String wireName = r'WorkLeaveTimesheetEntryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WorkLeaveTimesheetEntryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'work_date';
    yield serializers.serialize(
      object.workDate,
      specifiedType: const FullType(String),
    );
    yield r'minutes';
    yield serializers.serialize(
      object.minutes,
      specifiedType: const FullType(num),
    );
    yield r'observation_ids';
    yield serializers.serialize(
      object.observationIds,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    if (object.leaveRequestId != null) {
      yield r'leave_request_id';
      yield serializers.serialize(
        object.leaveRequestId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    WorkLeaveTimesheetEntryDto object, {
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
    required WorkLeaveTimesheetEntryDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'work_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.workDate = valueDes;
          break;
        case r'minutes':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.minutes = valueDes;
          break;
        case r'observation_ids':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.observationIds.replace(valueDes);
          break;
        case r'leave_request_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.leaveRequestId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WorkLeaveTimesheetEntryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WorkLeaveTimesheetEntryDtoBuilder();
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
