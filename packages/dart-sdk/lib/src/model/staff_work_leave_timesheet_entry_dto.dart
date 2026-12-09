//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'staff_work_leave_timesheet_entry_dto.g.dart';

/// StaffWorkLeaveTimesheetEntryDto
///
/// Properties:
/// * [workDate]
/// * [minutes]
/// * [entryState]
/// * [observationIds]
/// * [leaveRequestId]
@BuiltValue()
abstract class StaffWorkLeaveTimesheetEntryDto
    implements
        Built<
          StaffWorkLeaveTimesheetEntryDto,
          StaffWorkLeaveTimesheetEntryDtoBuilder
        > {
  @BuiltValueField(wireName: r'work_date')
  Date get workDate;

  @BuiltValueField(wireName: r'minutes')
  num get minutes;

  @BuiltValueField(wireName: r'entry_state')
  String get entryState;

  @BuiltValueField(wireName: r'observation_ids')
  BuiltList<String> get observationIds;

  @BuiltValueField(wireName: r'leave_request_id')
  String? get leaveRequestId;

  StaffWorkLeaveTimesheetEntryDto._();

  factory StaffWorkLeaveTimesheetEntryDto([
    void updates(StaffWorkLeaveTimesheetEntryDtoBuilder b),
  ]) = _$StaffWorkLeaveTimesheetEntryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StaffWorkLeaveTimesheetEntryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StaffWorkLeaveTimesheetEntryDto> get serializer =>
      _$StaffWorkLeaveTimesheetEntryDtoSerializer();
}

class _$StaffWorkLeaveTimesheetEntryDtoSerializer
    implements PrimitiveSerializer<StaffWorkLeaveTimesheetEntryDto> {
  @override
  final Iterable<Type> types = const [
    StaffWorkLeaveTimesheetEntryDto,
    _$StaffWorkLeaveTimesheetEntryDto,
  ];

  @override
  final String wireName = r'StaffWorkLeaveTimesheetEntryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StaffWorkLeaveTimesheetEntryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'work_date';
    yield serializers.serialize(
      object.workDate,
      specifiedType: const FullType(Date),
    );
    yield r'minutes';
    yield serializers.serialize(
      object.minutes,
      specifiedType: const FullType(num),
    );
    yield r'entry_state';
    yield serializers.serialize(
      object.entryState,
      specifiedType: const FullType(String),
    );
    yield r'observation_ids';
    yield serializers.serialize(
      object.observationIds,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'leave_request_id';
    yield object.leaveRequestId == null
        ? null
        : serializers.serialize(
            object.leaveRequestId,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    StaffWorkLeaveTimesheetEntryDto object, {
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
    required StaffWorkLeaveTimesheetEntryDtoBuilder result,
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
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.workDate = valueDes;
          break;
        case r'minutes':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.minutes = valueDes;
          break;
        case r'entry_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.entryState = valueDes;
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
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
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
  StaffWorkLeaveTimesheetEntryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StaffWorkLeaveTimesheetEntryDtoBuilder();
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
