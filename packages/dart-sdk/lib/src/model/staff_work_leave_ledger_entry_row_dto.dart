//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'staff_work_leave_ledger_entry_row_dto.g.dart';

/// StaffWorkLeaveLedgerEntryRowDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [organizationId]
/// * [staffId]
/// * [leaveTypeCode]
/// * [policyVersionId]
/// * [entryType]
/// * [days] - Exact decimal days
/// * [leaveRequestId]
/// * [decisionId]
/// * [intentId]
/// * [createdBy]
/// * [createdAt]
@BuiltValue()
abstract class StaffWorkLeaveLedgerEntryRowDto
    implements
        Built<
          StaffWorkLeaveLedgerEntryRowDto,
          StaffWorkLeaveLedgerEntryRowDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'staff_id')
  String get staffId;

  @BuiltValueField(wireName: r'leave_type_code')
  String get leaveTypeCode;

  @BuiltValueField(wireName: r'policy_version_id')
  String? get policyVersionId;

  @BuiltValueField(wireName: r'entry_type')
  String get entryType;

  /// Exact decimal days
  @BuiltValueField(wireName: r'days')
  String get days;

  @BuiltValueField(wireName: r'leave_request_id')
  String? get leaveRequestId;

  @BuiltValueField(wireName: r'decision_id')
  String? get decisionId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'created_by')
  String? get createdBy;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  StaffWorkLeaveLedgerEntryRowDto._();

  factory StaffWorkLeaveLedgerEntryRowDto([
    void updates(StaffWorkLeaveLedgerEntryRowDtoBuilder b),
  ]) = _$StaffWorkLeaveLedgerEntryRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StaffWorkLeaveLedgerEntryRowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StaffWorkLeaveLedgerEntryRowDto> get serializer =>
      _$StaffWorkLeaveLedgerEntryRowDtoSerializer();
}

class _$StaffWorkLeaveLedgerEntryRowDtoSerializer
    implements PrimitiveSerializer<StaffWorkLeaveLedgerEntryRowDto> {
  @override
  final Iterable<Type> types = const [
    StaffWorkLeaveLedgerEntryRowDto,
    _$StaffWorkLeaveLedgerEntryRowDto,
  ];

  @override
  final String wireName = r'StaffWorkLeaveLedgerEntryRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StaffWorkLeaveLedgerEntryRowDto object, {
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
    yield r'leave_type_code';
    yield serializers.serialize(
      object.leaveTypeCode,
      specifiedType: const FullType(String),
    );
    yield r'policy_version_id';
    yield object.policyVersionId == null
        ? null
        : serializers.serialize(
            object.policyVersionId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'entry_type';
    yield serializers.serialize(
      object.entryType,
      specifiedType: const FullType(String),
    );
    yield r'days';
    yield serializers.serialize(
      object.days,
      specifiedType: const FullType(String),
    );
    yield r'leave_request_id';
    yield object.leaveRequestId == null
        ? null
        : serializers.serialize(
            object.leaveRequestId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'decision_id';
    yield object.decisionId == null
        ? null
        : serializers.serialize(
            object.decisionId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'created_by';
    yield object.createdBy == null
        ? null
        : serializers.serialize(
            object.createdBy,
            specifiedType: const FullType.nullable(String),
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
    StaffWorkLeaveLedgerEntryRowDto object, {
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
    required StaffWorkLeaveLedgerEntryRowDtoBuilder result,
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
        case r'leave_type_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.leaveTypeCode = valueDes;
          break;
        case r'policy_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.policyVersionId = valueDes;
          break;
        case r'entry_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.entryType = valueDes;
          break;
        case r'days':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.days = valueDes;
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
        case r'decision_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.decisionId = valueDes;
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
        case r'created_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.createdBy = valueDes;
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
  StaffWorkLeaveLedgerEntryRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StaffWorkLeaveLedgerEntryRowDtoBuilder();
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
