//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/asset_maintenance_findings_detail_dto.dart';
import 'package:brightpath_api/src/model/asset_maintenance_cost_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_maintenance_completion_dto.g.dart';

/// AssetMaintenanceCompletionDto
///
/// Properties:
/// * [id]
/// * [workOrderVersion]
/// * [performerRef]
/// * [performedAt]
/// * [performedLocalDate]
/// * [performedLocalTime]
/// * [performedTimezone]
/// * [findings]
/// * [findingsDetail]
/// * [cost]
/// * [financeRef]
/// * [inspectionRef]
/// * [nextDueRule]
/// * [acceptedBy]
/// * [acceptedAt]
/// * [supersedesCompletionId]
/// * [supersededByCompletionId]
/// * [createdAt]
@BuiltValue()
abstract class AssetMaintenanceCompletionDto
    implements
        Built<
          AssetMaintenanceCompletionDto,
          AssetMaintenanceCompletionDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'work_order_version')
  num get workOrderVersion;

  @BuiltValueField(wireName: r'performer_ref')
  String get performerRef;

  @BuiltValueField(wireName: r'performed_at')
  DateTime get performedAt;

  @BuiltValueField(wireName: r'performed_local_date')
  String? get performedLocalDate;

  @BuiltValueField(wireName: r'performed_local_time')
  String? get performedLocalTime;

  @BuiltValueField(wireName: r'performed_timezone')
  String? get performedTimezone;

  @BuiltValueField(wireName: r'findings')
  String? get findings;

  @BuiltValueField(wireName: r'findings_detail')
  AssetMaintenanceFindingsDetailDto? get findingsDetail;

  @BuiltValueField(wireName: r'cost')
  AssetMaintenanceCostDto get cost;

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

  @BuiltValueField(wireName: r'superseded_by_completion_id')
  String? get supersededByCompletionId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  AssetMaintenanceCompletionDto._();

  factory AssetMaintenanceCompletionDto([
    void updates(AssetMaintenanceCompletionDtoBuilder b),
  ]) = _$AssetMaintenanceCompletionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetMaintenanceCompletionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetMaintenanceCompletionDto> get serializer =>
      _$AssetMaintenanceCompletionDtoSerializer();
}

class _$AssetMaintenanceCompletionDtoSerializer
    implements PrimitiveSerializer<AssetMaintenanceCompletionDto> {
  @override
  final Iterable<Type> types = const [
    AssetMaintenanceCompletionDto,
    _$AssetMaintenanceCompletionDto,
  ];

  @override
  final String wireName = r'AssetMaintenanceCompletionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetMaintenanceCompletionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'work_order_version';
    yield serializers.serialize(
      object.workOrderVersion,
      specifiedType: const FullType(num),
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
    yield r'performed_local_date';
    yield object.performedLocalDate == null
        ? null
        : serializers.serialize(
            object.performedLocalDate,
            specifiedType: const FullType.nullable(String),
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
    yield r'findings';
    yield object.findings == null
        ? null
        : serializers.serialize(
            object.findings,
            specifiedType: const FullType.nullable(String),
          );
    yield r'findings_detail';
    yield object.findingsDetail == null
        ? null
        : serializers.serialize(
            object.findingsDetail,
            specifiedType: const FullType.nullable(
              AssetMaintenanceFindingsDetailDto,
            ),
          );
    yield r'cost';
    yield serializers.serialize(
      object.cost,
      specifiedType: const FullType(AssetMaintenanceCostDto),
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
    yield r'superseded_by_completion_id';
    yield object.supersededByCompletionId == null
        ? null
        : serializers.serialize(
            object.supersededByCompletionId,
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
    AssetMaintenanceCompletionDto object, {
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
    required AssetMaintenanceCompletionDtoBuilder result,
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
        case r'work_order_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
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
        case r'performed_local_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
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
        case r'findings_detail':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      AssetMaintenanceFindingsDetailDto,
                    ),
                  )
                  as AssetMaintenanceFindingsDetailDto?;
          if (valueDes == null) continue;
          result.findingsDetail.replace(valueDes);
          break;
        case r'cost':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(AssetMaintenanceCostDto),
                  )
                  as AssetMaintenanceCostDto;
          result.cost.replace(valueDes);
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
        case r'superseded_by_completion_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.supersededByCompletionId = valueDes;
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
  AssetMaintenanceCompletionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetMaintenanceCompletionDtoBuilder();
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
