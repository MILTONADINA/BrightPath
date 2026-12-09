//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'work_leave_payroll_time_input_dto.g.dart';

/// WorkLeavePayrollTimeInputDto
///
/// Properties:
/// * [intentId]
/// * [cohortId]
/// * [staffId]
/// * [sourceKind]
/// * [sourceTimesheetVersionId]
/// * [sourceLeaveDecisionId]
/// * [adjustsId] - Existing input this attributable adjustment corrects
@BuiltValue()
abstract class WorkLeavePayrollTimeInputDto
    implements
        Built<
          WorkLeavePayrollTimeInputDto,
          WorkLeavePayrollTimeInputDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'cohort_id')
  String get cohortId;

  @BuiltValueField(wireName: r'staff_id')
  String get staffId;

  @BuiltValueField(wireName: r'source_kind')
  WorkLeavePayrollTimeInputDtoSourceKindEnum get sourceKind;
  // enum sourceKindEnum {  TIMESHEET,  LEAVE,  };

  @BuiltValueField(wireName: r'source_timesheet_version_id')
  String? get sourceTimesheetVersionId;

  @BuiltValueField(wireName: r'source_leave_decision_id')
  String? get sourceLeaveDecisionId;

  /// Existing input this attributable adjustment corrects
  @BuiltValueField(wireName: r'adjusts_id')
  String? get adjustsId;

  WorkLeavePayrollTimeInputDto._();

  factory WorkLeavePayrollTimeInputDto([
    void updates(WorkLeavePayrollTimeInputDtoBuilder b),
  ]) = _$WorkLeavePayrollTimeInputDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WorkLeavePayrollTimeInputDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WorkLeavePayrollTimeInputDto> get serializer =>
      _$WorkLeavePayrollTimeInputDtoSerializer();
}

class _$WorkLeavePayrollTimeInputDtoSerializer
    implements PrimitiveSerializer<WorkLeavePayrollTimeInputDto> {
  @override
  final Iterable<Type> types = const [
    WorkLeavePayrollTimeInputDto,
    _$WorkLeavePayrollTimeInputDto,
  ];

  @override
  final String wireName = r'WorkLeavePayrollTimeInputDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WorkLeavePayrollTimeInputDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'cohort_id';
    yield serializers.serialize(
      object.cohortId,
      specifiedType: const FullType(String),
    );
    yield r'staff_id';
    yield serializers.serialize(
      object.staffId,
      specifiedType: const FullType(String),
    );
    yield r'source_kind';
    yield serializers.serialize(
      object.sourceKind,
      specifiedType: const FullType(WorkLeavePayrollTimeInputDtoSourceKindEnum),
    );
    if (object.sourceTimesheetVersionId != null) {
      yield r'source_timesheet_version_id';
      yield serializers.serialize(
        object.sourceTimesheetVersionId,
        specifiedType: const FullType(String),
      );
    }
    if (object.sourceLeaveDecisionId != null) {
      yield r'source_leave_decision_id';
      yield serializers.serialize(
        object.sourceLeaveDecisionId,
        specifiedType: const FullType(String),
      );
    }
    if (object.adjustsId != null) {
      yield r'adjusts_id';
      yield serializers.serialize(
        object.adjustsId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    WorkLeavePayrollTimeInputDto object, {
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
    required WorkLeavePayrollTimeInputDtoBuilder result,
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
        case r'cohort_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.cohortId = valueDes;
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
        case r'source_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      WorkLeavePayrollTimeInputDtoSourceKindEnum,
                    ),
                  )
                  as WorkLeavePayrollTimeInputDtoSourceKindEnum;
          result.sourceKind = valueDes;
          break;
        case r'source_timesheet_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sourceTimesheetVersionId = valueDes;
          break;
        case r'source_leave_decision_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sourceLeaveDecisionId = valueDes;
          break;
        case r'adjusts_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.adjustsId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WorkLeavePayrollTimeInputDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WorkLeavePayrollTimeInputDtoBuilder();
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

class WorkLeavePayrollTimeInputDtoSourceKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'TIMESHEET')
  static const WorkLeavePayrollTimeInputDtoSourceKindEnum TIMESHEET =
      _$workLeavePayrollTimeInputDtoSourceKindEnum_TIMESHEET;
  @BuiltValueEnumConst(wireName: r'LEAVE')
  static const WorkLeavePayrollTimeInputDtoSourceKindEnum LEAVE =
      _$workLeavePayrollTimeInputDtoSourceKindEnum_LEAVE;

  static Serializer<WorkLeavePayrollTimeInputDtoSourceKindEnum>
  get serializer => _$workLeavePayrollTimeInputDtoSourceKindEnumSerializer;

  const WorkLeavePayrollTimeInputDtoSourceKindEnum._(String name) : super(name);

  static BuiltSet<WorkLeavePayrollTimeInputDtoSourceKindEnum> get values =>
      _$workLeavePayrollTimeInputDtoSourceKindEnumValues;
  static WorkLeavePayrollTimeInputDtoSourceKindEnum valueOf(String name) =>
      _$workLeavePayrollTimeInputDtoSourceKindEnumValueOf(name);
}
