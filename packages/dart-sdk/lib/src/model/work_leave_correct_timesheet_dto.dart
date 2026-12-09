//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/work_leave_timesheet_entry_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'work_leave_correct_timesheet_dto.g.dart';

/// WorkLeaveCorrectTimesheetDto
///
/// Properties:
/// * [intentId]
/// * [expectedVersion]
/// * [reason]
/// * [entries]
@BuiltValue()
abstract class WorkLeaveCorrectTimesheetDto
    implements
        Built<
          WorkLeaveCorrectTimesheetDto,
          WorkLeaveCorrectTimesheetDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'entries')
  BuiltList<WorkLeaveTimesheetEntryDto> get entries;

  WorkLeaveCorrectTimesheetDto._();

  factory WorkLeaveCorrectTimesheetDto([
    void updates(WorkLeaveCorrectTimesheetDtoBuilder b),
  ]) = _$WorkLeaveCorrectTimesheetDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WorkLeaveCorrectTimesheetDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WorkLeaveCorrectTimesheetDto> get serializer =>
      _$WorkLeaveCorrectTimesheetDtoSerializer();
}

class _$WorkLeaveCorrectTimesheetDtoSerializer
    implements PrimitiveSerializer<WorkLeaveCorrectTimesheetDto> {
  @override
  final Iterable<Type> types = const [
    WorkLeaveCorrectTimesheetDto,
    _$WorkLeaveCorrectTimesheetDto,
  ];

  @override
  final String wireName = r'WorkLeaveCorrectTimesheetDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WorkLeaveCorrectTimesheetDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'entries';
    yield serializers.serialize(
      object.entries,
      specifiedType: const FullType(BuiltList, [
        FullType(WorkLeaveTimesheetEntryDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    WorkLeaveCorrectTimesheetDto object, {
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
    required WorkLeaveCorrectTimesheetDtoBuilder result,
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
        case r'expected_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expectedVersion = valueDes;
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
        case r'entries':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(WorkLeaveTimesheetEntryDto),
                    ]),
                  )
                  as BuiltList<WorkLeaveTimesheetEntryDto>;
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
  WorkLeaveCorrectTimesheetDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WorkLeaveCorrectTimesheetDtoBuilder();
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
