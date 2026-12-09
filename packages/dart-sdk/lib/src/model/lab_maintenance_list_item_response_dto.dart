//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/lab_maintenance_equipment_summary_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lab_maintenance_list_item_response_dto.g.dart';

/// LabMaintenanceListItemResponseDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [equipmentId]
/// * [type]
/// * [description]
/// * [scheduledDate]
/// * [status]
/// * [performedBy]
/// * [cost] - Exact decimal maintenance cost; never a JSON number
/// * [completedAt]
/// * [notes]
/// * [createdAt]
/// * [updatedAt]
/// * [labEquipment]
@BuiltValue()
abstract class LabMaintenanceListItemResponseDto
    implements
        Built<
          LabMaintenanceListItemResponseDto,
          LabMaintenanceListItemResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'equipment_id')
  String get equipmentId;

  @BuiltValueField(wireName: r'type')
  String get type;

  @BuiltValueField(wireName: r'description')
  String? get description;

  @BuiltValueField(wireName: r'scheduled_date')
  DateTime get scheduledDate;

  @BuiltValueField(wireName: r'status')
  String? get status;

  @BuiltValueField(wireName: r'performed_by')
  String? get performedBy;

  /// Exact decimal maintenance cost; never a JSON number
  @BuiltValueField(wireName: r'cost')
  String? get cost;

  @BuiltValueField(wireName: r'completed_at')
  DateTime? get completedAt;

  @BuiltValueField(wireName: r'notes')
  String? get notes;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime get updatedAt;

  @BuiltValueField(wireName: r'lab_equipment')
  LabMaintenanceEquipmentSummaryResponseDto get labEquipment;

  LabMaintenanceListItemResponseDto._();

  factory LabMaintenanceListItemResponseDto([
    void updates(LabMaintenanceListItemResponseDtoBuilder b),
  ]) = _$LabMaintenanceListItemResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LabMaintenanceListItemResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LabMaintenanceListItemResponseDto> get serializer =>
      _$LabMaintenanceListItemResponseDtoSerializer();
}

class _$LabMaintenanceListItemResponseDtoSerializer
    implements PrimitiveSerializer<LabMaintenanceListItemResponseDto> {
  @override
  final Iterable<Type> types = const [
    LabMaintenanceListItemResponseDto,
    _$LabMaintenanceListItemResponseDto,
  ];

  @override
  final String wireName = r'LabMaintenanceListItemResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LabMaintenanceListItemResponseDto object, {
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
    yield r'equipment_id';
    yield serializers.serialize(
      object.equipmentId,
      specifiedType: const FullType(String),
    );
    yield r'type';
    yield serializers.serialize(
      object.type,
      specifiedType: const FullType(String),
    );
    yield r'description';
    yield object.description == null
        ? null
        : serializers.serialize(
            object.description,
            specifiedType: const FullType.nullable(String),
          );
    yield r'scheduled_date';
    yield serializers.serialize(
      object.scheduledDate,
      specifiedType: const FullType(DateTime),
    );
    yield r'status';
    yield object.status == null
        ? null
        : serializers.serialize(
            object.status,
            specifiedType: const FullType.nullable(String),
          );
    yield r'performed_by';
    yield object.performedBy == null
        ? null
        : serializers.serialize(
            object.performedBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'cost';
    yield object.cost == null
        ? null
        : serializers.serialize(
            object.cost,
            specifiedType: const FullType.nullable(String),
          );
    yield r'completed_at';
    yield object.completedAt == null
        ? null
        : serializers.serialize(
            object.completedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'notes';
    yield object.notes == null
        ? null
        : serializers.serialize(
            object.notes,
            specifiedType: const FullType.nullable(String),
          );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'updated_at';
    yield serializers.serialize(
      object.updatedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'lab_equipment';
    yield serializers.serialize(
      object.labEquipment,
      specifiedType: const FullType(LabMaintenanceEquipmentSummaryResponseDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LabMaintenanceListItemResponseDto object, {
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
    required LabMaintenanceListItemResponseDtoBuilder result,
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
        case r'equipment_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.equipmentId = valueDes;
          break;
        case r'type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.type = valueDes;
          break;
        case r'description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.description = valueDes;
          break;
        case r'scheduled_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.scheduledDate = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.status = valueDes;
          break;
        case r'performed_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.performedBy = valueDes;
          break;
        case r'cost':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.cost = valueDes;
          break;
        case r'completed_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.completedAt = valueDes;
          break;
        case r'notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.notes = valueDes;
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
        case r'updated_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.updatedAt = valueDes;
          break;
        case r'lab_equipment':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LabMaintenanceEquipmentSummaryResponseDto,
                    ),
                  )
                  as LabMaintenanceEquipmentSummaryResponseDto;
          result.labEquipment.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LabMaintenanceListItemResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LabMaintenanceListItemResponseDtoBuilder();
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
