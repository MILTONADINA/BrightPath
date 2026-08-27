//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lab_maintenance_equipment_response_dto.g.dart';

/// LabMaintenanceEquipmentResponseDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [organizationId]
/// * [name]
/// * [assetCode]
/// * [category]
/// * [location]
/// * [status]
/// * [purchaseDate]
/// * [purchasePrice] - Exact decimal purchase price; never a JSON number
/// * [warrantyExpiry]
/// * [lastMaintenance]
/// * [nextMaintenanceDue]
/// * [notes]
/// * [createdAt]
/// * [updatedAt]
@BuiltValue()
abstract class LabMaintenanceEquipmentResponseDto
    implements
        Built<
          LabMaintenanceEquipmentResponseDto,
          LabMaintenanceEquipmentResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String? get organizationId;

  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'asset_code')
  String get assetCode;

  @BuiltValueField(wireName: r'category')
  String? get category;

  @BuiltValueField(wireName: r'location')
  String? get location;

  @BuiltValueField(wireName: r'status')
  String? get status;

  @BuiltValueField(wireName: r'purchase_date')
  DateTime? get purchaseDate;

  /// Exact decimal purchase price; never a JSON number
  @BuiltValueField(wireName: r'purchase_price')
  String? get purchasePrice;

  @BuiltValueField(wireName: r'warranty_expiry')
  DateTime? get warrantyExpiry;

  @BuiltValueField(wireName: r'last_maintenance')
  DateTime? get lastMaintenance;

  @BuiltValueField(wireName: r'next_maintenance_due')
  DateTime? get nextMaintenanceDue;

  @BuiltValueField(wireName: r'notes')
  String? get notes;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime get updatedAt;

  LabMaintenanceEquipmentResponseDto._();

  factory LabMaintenanceEquipmentResponseDto([
    void updates(LabMaintenanceEquipmentResponseDtoBuilder b),
  ]) = _$LabMaintenanceEquipmentResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LabMaintenanceEquipmentResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LabMaintenanceEquipmentResponseDto> get serializer =>
      _$LabMaintenanceEquipmentResponseDtoSerializer();
}

class _$LabMaintenanceEquipmentResponseDtoSerializer
    implements PrimitiveSerializer<LabMaintenanceEquipmentResponseDto> {
  @override
  final Iterable<Type> types = const [
    LabMaintenanceEquipmentResponseDto,
    _$LabMaintenanceEquipmentResponseDto,
  ];

  @override
  final String wireName = r'LabMaintenanceEquipmentResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LabMaintenanceEquipmentResponseDto object, {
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
    yield object.organizationId == null
        ? null
        : serializers.serialize(
            object.organizationId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'asset_code';
    yield serializers.serialize(
      object.assetCode,
      specifiedType: const FullType(String),
    );
    yield r'category';
    yield object.category == null
        ? null
        : serializers.serialize(
            object.category,
            specifiedType: const FullType.nullable(String),
          );
    yield r'location';
    yield object.location == null
        ? null
        : serializers.serialize(
            object.location,
            specifiedType: const FullType.nullable(String),
          );
    yield r'status';
    yield object.status == null
        ? null
        : serializers.serialize(
            object.status,
            specifiedType: const FullType.nullable(String),
          );
    yield r'purchase_date';
    yield object.purchaseDate == null
        ? null
        : serializers.serialize(
            object.purchaseDate,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'purchase_price';
    yield object.purchasePrice == null
        ? null
        : serializers.serialize(
            object.purchasePrice,
            specifiedType: const FullType.nullable(String),
          );
    yield r'warranty_expiry';
    yield object.warrantyExpiry == null
        ? null
        : serializers.serialize(
            object.warrantyExpiry,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'last_maintenance';
    yield object.lastMaintenance == null
        ? null
        : serializers.serialize(
            object.lastMaintenance,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'next_maintenance_due';
    yield object.nextMaintenanceDue == null
        ? null
        : serializers.serialize(
            object.nextMaintenanceDue,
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
  }

  @override
  Object serialize(
    Serializers serializers,
    LabMaintenanceEquipmentResponseDto object, {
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
    required LabMaintenanceEquipmentResponseDtoBuilder result,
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
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.organizationId = valueDes;
          break;
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'asset_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assetCode = valueDes;
          break;
        case r'category':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.category = valueDes;
          break;
        case r'location':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.location = valueDes;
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
        case r'purchase_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.purchaseDate = valueDes;
          break;
        case r'purchase_price':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.purchasePrice = valueDes;
          break;
        case r'warranty_expiry':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.warrantyExpiry = valueDes;
          break;
        case r'last_maintenance':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.lastMaintenance = valueDes;
          break;
        case r'next_maintenance_due':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.nextMaintenanceDue = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LabMaintenanceEquipmentResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LabMaintenanceEquipmentResponseDtoBuilder();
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
