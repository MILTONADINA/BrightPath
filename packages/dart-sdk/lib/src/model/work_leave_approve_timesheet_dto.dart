//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'work_leave_approve_timesheet_dto.g.dart';

/// WorkLeaveApproveTimesheetDto
///
/// Properties:
/// * [intentId]
/// * [expectedVersion]
/// * [reviewedEntryIds] - Disputed, unresolved and leave-overlap entries explicitly reviewed
/// * [reason]
@BuiltValue()
abstract class WorkLeaveApproveTimesheetDto
    implements
        Built<
          WorkLeaveApproveTimesheetDto,
          WorkLeaveApproveTimesheetDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  /// Disputed, unresolved and leave-overlap entries explicitly reviewed
  @BuiltValueField(wireName: r'reviewed_entry_ids')
  BuiltList<String> get reviewedEntryIds;

  @BuiltValueField(wireName: r'reason')
  String? get reason;

  WorkLeaveApproveTimesheetDto._();

  factory WorkLeaveApproveTimesheetDto([
    void updates(WorkLeaveApproveTimesheetDtoBuilder b),
  ]) = _$WorkLeaveApproveTimesheetDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WorkLeaveApproveTimesheetDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WorkLeaveApproveTimesheetDto> get serializer =>
      _$WorkLeaveApproveTimesheetDtoSerializer();
}

class _$WorkLeaveApproveTimesheetDtoSerializer
    implements PrimitiveSerializer<WorkLeaveApproveTimesheetDto> {
  @override
  final Iterable<Type> types = const [
    WorkLeaveApproveTimesheetDto,
    _$WorkLeaveApproveTimesheetDto,
  ];

  @override
  final String wireName = r'WorkLeaveApproveTimesheetDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WorkLeaveApproveTimesheetDto object, {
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
    yield r'reviewed_entry_ids';
    yield serializers.serialize(
      object.reviewedEntryIds,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    if (object.reason != null) {
      yield r'reason';
      yield serializers.serialize(
        object.reason,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    WorkLeaveApproveTimesheetDto object, {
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
    required WorkLeaveApproveTimesheetDtoBuilder result,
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
        case r'reviewed_entry_ids':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.reviewedEntryIds.replace(valueDes);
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
  WorkLeaveApproveTimesheetDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WorkLeaveApproveTimesheetDtoBuilder();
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
