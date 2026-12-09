//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/staff_work_leave_timesheet_entry_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'staff_work_leave_timesheet_prepared_response_dto.g.dart';

/// StaffWorkLeaveTimesheetPreparedResponseDto
///
/// Properties:
/// * [id]
/// * [currentVersion]
/// * [state] - Absent on an idempotent replay
/// * [entries] - Absent on an idempotent replay
@BuiltValue()
abstract class StaffWorkLeaveTimesheetPreparedResponseDto
    implements
        Built<
          StaffWorkLeaveTimesheetPreparedResponseDto,
          StaffWorkLeaveTimesheetPreparedResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'current_version')
  num get currentVersion;

  /// Absent on an idempotent replay
  @BuiltValueField(wireName: r'state')
  String? get state;

  /// Absent on an idempotent replay
  @BuiltValueField(wireName: r'entries')
  BuiltList<StaffWorkLeaveTimesheetEntryDto>? get entries;

  StaffWorkLeaveTimesheetPreparedResponseDto._();

  factory StaffWorkLeaveTimesheetPreparedResponseDto([
    void updates(StaffWorkLeaveTimesheetPreparedResponseDtoBuilder b),
  ]) = _$StaffWorkLeaveTimesheetPreparedResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StaffWorkLeaveTimesheetPreparedResponseDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StaffWorkLeaveTimesheetPreparedResponseDto>
  get serializer => _$StaffWorkLeaveTimesheetPreparedResponseDtoSerializer();
}

class _$StaffWorkLeaveTimesheetPreparedResponseDtoSerializer
    implements PrimitiveSerializer<StaffWorkLeaveTimesheetPreparedResponseDto> {
  @override
  final Iterable<Type> types = const [
    StaffWorkLeaveTimesheetPreparedResponseDto,
    _$StaffWorkLeaveTimesheetPreparedResponseDto,
  ];

  @override
  final String wireName = r'StaffWorkLeaveTimesheetPreparedResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StaffWorkLeaveTimesheetPreparedResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'current_version';
    yield serializers.serialize(
      object.currentVersion,
      specifiedType: const FullType(num),
    );
    if (object.state != null) {
      yield r'state';
      yield serializers.serialize(
        object.state,
        specifiedType: const FullType(String),
      );
    }
    if (object.entries != null) {
      yield r'entries';
      yield serializers.serialize(
        object.entries,
        specifiedType: const FullType(BuiltList, [
          FullType(StaffWorkLeaveTimesheetEntryDto),
        ]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    StaffWorkLeaveTimesheetPreparedResponseDto object, {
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
    required StaffWorkLeaveTimesheetPreparedResponseDtoBuilder result,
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
        case r'current_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.currentVersion = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.state = valueDes;
          break;
        case r'entries':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(StaffWorkLeaveTimesheetEntryDto),
                    ]),
                  )
                  as BuiltList<StaffWorkLeaveTimesheetEntryDto>;
          result.entries.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StaffWorkLeaveTimesheetPreparedResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StaffWorkLeaveTimesheetPreparedResponseDtoBuilder();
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
