//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/work_leave_shift_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'work_leave_draft_schedule_dto.g.dart';

/// WorkLeaveDraftScheduleDto
///
/// Properties:
/// * [intentId]
/// * [staffId]
/// * [expectedVersion] - Latest schedule version the draft is based on (0 = none)
/// * [effectiveFrom]
/// * [noticeRequired]
/// * [noticeRef]
/// * [shifts]
@BuiltValue()
abstract class WorkLeaveDraftScheduleDto
    implements
        Built<WorkLeaveDraftScheduleDto, WorkLeaveDraftScheduleDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'staff_id')
  String get staffId;

  /// Latest schedule version the draft is based on (0 = none)
  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  @BuiltValueField(wireName: r'effective_from')
  String get effectiveFrom;

  @BuiltValueField(wireName: r'notice_required')
  bool get noticeRequired;

  @BuiltValueField(wireName: r'notice_ref')
  String? get noticeRef;

  @BuiltValueField(wireName: r'shifts')
  BuiltList<WorkLeaveShiftDto> get shifts;

  WorkLeaveDraftScheduleDto._();

  factory WorkLeaveDraftScheduleDto([
    void updates(WorkLeaveDraftScheduleDtoBuilder b),
  ]) = _$WorkLeaveDraftScheduleDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WorkLeaveDraftScheduleDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WorkLeaveDraftScheduleDto> get serializer =>
      _$WorkLeaveDraftScheduleDtoSerializer();
}

class _$WorkLeaveDraftScheduleDtoSerializer
    implements PrimitiveSerializer<WorkLeaveDraftScheduleDto> {
  @override
  final Iterable<Type> types = const [
    WorkLeaveDraftScheduleDto,
    _$WorkLeaveDraftScheduleDto,
  ];

  @override
  final String wireName = r'WorkLeaveDraftScheduleDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WorkLeaveDraftScheduleDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'staff_id';
    yield serializers.serialize(
      object.staffId,
      specifiedType: const FullType(String),
    );
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(String),
    );
    yield r'notice_required';
    yield serializers.serialize(
      object.noticeRequired,
      specifiedType: const FullType(bool),
    );
    if (object.noticeRef != null) {
      yield r'notice_ref';
      yield serializers.serialize(
        object.noticeRef,
        specifiedType: const FullType(String),
      );
    }
    yield r'shifts';
    yield serializers.serialize(
      object.shifts,
      specifiedType: const FullType(BuiltList, [FullType(WorkLeaveShiftDto)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    WorkLeaveDraftScheduleDto object, {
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
    required WorkLeaveDraftScheduleDtoBuilder result,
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
        case r'staff_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.staffId = valueDes;
          break;
        case r'expected_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expectedVersion = valueDes;
          break;
        case r'effective_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.effectiveFrom = valueDes;
          break;
        case r'notice_required':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.noticeRequired = valueDes;
          break;
        case r'notice_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.noticeRef = valueDes;
          break;
        case r'shifts':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(WorkLeaveShiftDto),
                    ]),
                  )
                  as BuiltList<WorkLeaveShiftDto>;
          result.shifts.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WorkLeaveDraftScheduleDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WorkLeaveDraftScheduleDtoBuilder();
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
