//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/maintenance_completion_findings_detail_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'maintenance_completion_row_dto.g.dart';

/// MaintenanceCompletionRowDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [maintenanceRequestId]
/// * [intentId]
/// * [intentDigest]
/// * [workOrderVersion]
/// * [performerRef]
/// * [performedAt]
/// * [findings]
/// * [costAmount] - Exact decimal serialised as a JSON string
/// * [costCurrency]
/// * [financeRef]
/// * [inspectionRef]
/// * [nextDueRule]
/// * [acceptedBy]
/// * [acceptedAt]
/// * [supersedesCompletionId]
/// * [createdBy]
/// * [createdAt]
/// * [organizationId]
/// * [assetId]
/// * [performedLocalDate] - Calendar date (UTC midnight)
/// * [performedLocalTime]
/// * [performedTimezone]
/// * [findingsDetail] - jsonb (findingsDetailJson); null when none was recorded
@BuiltValue()
abstract class MaintenanceCompletionRowDto
    implements
        Built<MaintenanceCompletionRowDto, MaintenanceCompletionRowDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'maintenance_request_id')
  String get maintenanceRequestId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'intent_digest')
  String get intentDigest;

  @BuiltValueField(wireName: r'work_order_version')
  int get workOrderVersion;

  @BuiltValueField(wireName: r'performer_ref')
  String get performerRef;

  @BuiltValueField(wireName: r'performed_at')
  DateTime get performedAt;

  @BuiltValueField(wireName: r'findings')
  String? get findings;

  /// Exact decimal serialised as a JSON string
  @BuiltValueField(wireName: r'cost_amount')
  String get costAmount;

  @BuiltValueField(wireName: r'cost_currency')
  String get costCurrency;

  @BuiltValueField(wireName: r'finance_ref')
  String get financeRef;

  @BuiltValueField(wireName: r'inspection_ref')
  String get inspectionRef;

  @BuiltValueField(wireName: r'next_due_rule')
  String get nextDueRule;

  @BuiltValueField(wireName: r'accepted_by')
  String get acceptedBy;

  @BuiltValueField(wireName: r'accepted_at')
  DateTime get acceptedAt;

  @BuiltValueField(wireName: r'supersedes_completion_id')
  String? get supersedesCompletionId;

  @BuiltValueField(wireName: r'created_by')
  String get createdBy;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'asset_id')
  String? get assetId;

  /// Calendar date (UTC midnight)
  @BuiltValueField(wireName: r'performed_local_date')
  DateTime? get performedLocalDate;

  @BuiltValueField(wireName: r'performed_local_time')
  String? get performedLocalTime;

  @BuiltValueField(wireName: r'performed_timezone')
  String? get performedTimezone;

  /// jsonb (findingsDetailJson); null when none was recorded
  @BuiltValueField(wireName: r'findings_detail')
  MaintenanceCompletionFindingsDetailDto? get findingsDetail;

  MaintenanceCompletionRowDto._();

  factory MaintenanceCompletionRowDto([
    void updates(MaintenanceCompletionRowDtoBuilder b),
  ]) = _$MaintenanceCompletionRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(MaintenanceCompletionRowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<MaintenanceCompletionRowDto> get serializer =>
      _$MaintenanceCompletionRowDtoSerializer();
}

class _$MaintenanceCompletionRowDtoSerializer
    implements PrimitiveSerializer<MaintenanceCompletionRowDto> {
  @override
  final Iterable<Type> types = const [
    MaintenanceCompletionRowDto,
    _$MaintenanceCompletionRowDto,
  ];

  @override
  final String wireName = r'MaintenanceCompletionRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    MaintenanceCompletionRowDto object, {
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
    yield r'maintenance_request_id';
    yield serializers.serialize(
      object.maintenanceRequestId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'intent_digest';
    yield serializers.serialize(
      object.intentDigest,
      specifiedType: const FullType(String),
    );
    yield r'work_order_version';
    yield serializers.serialize(
      object.workOrderVersion,
      specifiedType: const FullType(int),
    );
    yield r'performer_ref';
    yield serializers.serialize(
      object.performerRef,
      specifiedType: const FullType(String),
    );
    yield r'performed_at';
    yield serializers.serialize(
      object.performedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'findings';
    yield object.findings == null
        ? null
        : serializers.serialize(
            object.findings,
            specifiedType: const FullType.nullable(String),
          );
    yield r'cost_amount';
    yield serializers.serialize(
      object.costAmount,
      specifiedType: const FullType(String),
    );
    yield r'cost_currency';
    yield serializers.serialize(
      object.costCurrency,
      specifiedType: const FullType(String),
    );
    yield r'finance_ref';
    yield serializers.serialize(
      object.financeRef,
      specifiedType: const FullType(String),
    );
    yield r'inspection_ref';
    yield serializers.serialize(
      object.inspectionRef,
      specifiedType: const FullType(String),
    );
    yield r'next_due_rule';
    yield serializers.serialize(
      object.nextDueRule,
      specifiedType: const FullType(String),
    );
    yield r'accepted_by';
    yield serializers.serialize(
      object.acceptedBy,
      specifiedType: const FullType(String),
    );
    yield r'accepted_at';
    yield serializers.serialize(
      object.acceptedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'supersedes_completion_id';
    yield object.supersedesCompletionId == null
        ? null
        : serializers.serialize(
            object.supersedesCompletionId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'created_by';
    yield serializers.serialize(
      object.createdBy,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'asset_id';
    yield object.assetId == null
        ? null
        : serializers.serialize(
            object.assetId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'performed_local_date';
    yield object.performedLocalDate == null
        ? null
        : serializers.serialize(
            object.performedLocalDate,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'performed_local_time';
    yield object.performedLocalTime == null
        ? null
        : serializers.serialize(
            object.performedLocalTime,
            specifiedType: const FullType.nullable(String),
          );
    yield r'performed_timezone';
    yield object.performedTimezone == null
        ? null
        : serializers.serialize(
            object.performedTimezone,
            specifiedType: const FullType.nullable(String),
          );
    yield r'findings_detail';
    yield object.findingsDetail == null
        ? null
        : serializers.serialize(
            object.findingsDetail,
            specifiedType: const FullType.nullable(
              MaintenanceCompletionFindingsDetailDto,
            ),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    MaintenanceCompletionRowDto object, {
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
    required MaintenanceCompletionRowDtoBuilder result,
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
        case r'maintenance_request_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.maintenanceRequestId = valueDes;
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
        case r'intent_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentDigest = valueDes;
          break;
        case r'work_order_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.workOrderVersion = valueDes;
          break;
        case r'performer_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.performerRef = valueDes;
          break;
        case r'performed_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.performedAt = valueDes;
          break;
        case r'findings':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.findings = valueDes;
          break;
        case r'cost_amount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.costAmount = valueDes;
          break;
        case r'cost_currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.costCurrency = valueDes;
          break;
        case r'finance_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.financeRef = valueDes;
          break;
        case r'inspection_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.inspectionRef = valueDes;
          break;
        case r'next_due_rule':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.nextDueRule = valueDes;
          break;
        case r'accepted_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.acceptedBy = valueDes;
          break;
        case r'accepted_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.acceptedAt = valueDes;
          break;
        case r'supersedes_completion_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.supersedesCompletionId = valueDes;
          break;
        case r'created_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'asset_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.assetId = valueDes;
          break;
        case r'performed_local_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.performedLocalDate = valueDes;
          break;
        case r'performed_local_time':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.performedLocalTime = valueDes;
          break;
        case r'performed_timezone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.performedTimezone = valueDes;
          break;
        case r'findings_detail':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      MaintenanceCompletionFindingsDetailDto,
                    ),
                  )
                  as MaintenanceCompletionFindingsDetailDto?;
          if (valueDes == null) continue;
          result.findingsDetail.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  MaintenanceCompletionRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = MaintenanceCompletionRowDtoBuilder();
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
