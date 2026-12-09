//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'staff_work_leave_payroll_time_input_row_dto.g.dart';

/// StaffWorkLeavePayrollTimeInputRowDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [organizationId]
/// * [staffId]
/// * [cohortId]
/// * [sourceKind]
/// * [sourceTimesheetVersionId]
/// * [sourceLeaveDecisionId]
/// * [adjustsId]
/// * [admittedBy]
/// * [intentId]
/// * [requestDigest]
/// * [createdAt]
@BuiltValue()
abstract class StaffWorkLeavePayrollTimeInputRowDto
    implements
        Built<
          StaffWorkLeavePayrollTimeInputRowDto,
          StaffWorkLeavePayrollTimeInputRowDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'staff_id')
  String get staffId;

  @BuiltValueField(wireName: r'cohort_id')
  String get cohortId;

  @BuiltValueField(wireName: r'source_kind')
  String get sourceKind;

  @BuiltValueField(wireName: r'source_timesheet_version_id')
  String? get sourceTimesheetVersionId;

  @BuiltValueField(wireName: r'source_leave_decision_id')
  String? get sourceLeaveDecisionId;

  @BuiltValueField(wireName: r'adjusts_id')
  String? get adjustsId;

  @BuiltValueField(wireName: r'admitted_by')
  String get admittedBy;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'request_digest')
  String get requestDigest;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  StaffWorkLeavePayrollTimeInputRowDto._();

  factory StaffWorkLeavePayrollTimeInputRowDto([
    void updates(StaffWorkLeavePayrollTimeInputRowDtoBuilder b),
  ]) = _$StaffWorkLeavePayrollTimeInputRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StaffWorkLeavePayrollTimeInputRowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StaffWorkLeavePayrollTimeInputRowDto> get serializer =>
      _$StaffWorkLeavePayrollTimeInputRowDtoSerializer();
}

class _$StaffWorkLeavePayrollTimeInputRowDtoSerializer
    implements PrimitiveSerializer<StaffWorkLeavePayrollTimeInputRowDto> {
  @override
  final Iterable<Type> types = const [
    StaffWorkLeavePayrollTimeInputRowDto,
    _$StaffWorkLeavePayrollTimeInputRowDto,
  ];

  @override
  final String wireName = r'StaffWorkLeavePayrollTimeInputRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StaffWorkLeavePayrollTimeInputRowDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'staff_id';
    yield serializers.serialize(
      object.staffId,
      specifiedType: const FullType(String),
    );
    yield r'cohort_id';
    yield serializers.serialize(
      object.cohortId,
      specifiedType: const FullType(String),
    );
    yield r'source_kind';
    yield serializers.serialize(
      object.sourceKind,
      specifiedType: const FullType(String),
    );
    yield r'source_timesheet_version_id';
    yield object.sourceTimesheetVersionId == null
        ? null
        : serializers.serialize(
            object.sourceTimesheetVersionId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'source_leave_decision_id';
    yield object.sourceLeaveDecisionId == null
        ? null
        : serializers.serialize(
            object.sourceLeaveDecisionId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'adjusts_id';
    yield object.adjustsId == null
        ? null
        : serializers.serialize(
            object.adjustsId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'admitted_by';
    yield serializers.serialize(
      object.admittedBy,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'request_digest';
    yield serializers.serialize(
      object.requestDigest,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StaffWorkLeavePayrollTimeInputRowDto object, {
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
    required StaffWorkLeavePayrollTimeInputRowDtoBuilder result,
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
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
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
        case r'cohort_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.cohortId = valueDes;
          break;
        case r'source_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sourceKind = valueDes;
          break;
        case r'source_timesheet_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.sourceTimesheetVersionId = valueDes;
          break;
        case r'source_leave_decision_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.sourceLeaveDecisionId = valueDes;
          break;
        case r'adjusts_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.adjustsId = valueDes;
          break;
        case r'admitted_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.admittedBy = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'request_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.requestDigest = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StaffWorkLeavePayrollTimeInputRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StaffWorkLeavePayrollTimeInputRowDtoBuilder();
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
