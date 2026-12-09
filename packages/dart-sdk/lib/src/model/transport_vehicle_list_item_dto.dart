//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/transport_vehicle_assignment_with_driver_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transport_vehicle_list_item_dto.g.dart';

/// TransportVehicleListItemDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [organizationId]
/// * [vehicleRegistration]
/// * [vehicleType]
/// * [make]
/// * [model]
/// * [year]
/// * [capacity]
/// * [insurancePolicy]
/// * [insuranceExpiry]
/// * [lastServiceDate]
/// * [nextServiceDue]
/// * [status]
/// * [condition]
/// * [fuelType]
/// * [notes]
/// * [currentMileage]
/// * [createdAt]
/// * [updatedAt]
/// * [serviceDue] - Derived: next_service_due has arrived (tenant-local day)
/// * [driverVehicleAssignments]
@BuiltValue()
abstract class TransportVehicleListItemDto
    implements
        Built<TransportVehicleListItemDto, TransportVehicleListItemDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'vehicle_registration')
  String get vehicleRegistration;

  @BuiltValueField(wireName: r'vehicle_type')
  String get vehicleType;

  @BuiltValueField(wireName: r'make')
  String? get make;

  @BuiltValueField(wireName: r'model')
  String? get model;

  @BuiltValueField(wireName: r'year')
  num? get year;

  @BuiltValueField(wireName: r'capacity')
  num get capacity;

  @BuiltValueField(wireName: r'insurance_policy')
  String? get insurancePolicy;

  @BuiltValueField(wireName: r'insurance_expiry')
  DateTime? get insuranceExpiry;

  @BuiltValueField(wireName: r'last_service_date')
  DateTime? get lastServiceDate;

  @BuiltValueField(wireName: r'next_service_due')
  DateTime? get nextServiceDue;

  @BuiltValueField(wireName: r'status')
  String? get status;

  @BuiltValueField(wireName: r'condition')
  String? get condition;

  @BuiltValueField(wireName: r'fuel_type')
  String? get fuelType;

  @BuiltValueField(wireName: r'notes')
  String? get notes;

  @BuiltValueField(wireName: r'current_mileage')
  num? get currentMileage;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime get updatedAt;

  /// Derived: next_service_due has arrived (tenant-local day)
  @BuiltValueField(wireName: r'service_due')
  bool get serviceDue;

  @BuiltValueField(wireName: r'driver_vehicle_assignments')
  BuiltList<TransportVehicleAssignmentWithDriverDto>
  get driverVehicleAssignments;

  TransportVehicleListItemDto._();

  factory TransportVehicleListItemDto([
    void updates(TransportVehicleListItemDtoBuilder b),
  ]) = _$TransportVehicleListItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TransportVehicleListItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TransportVehicleListItemDto> get serializer =>
      _$TransportVehicleListItemDtoSerializer();
}

class _$TransportVehicleListItemDtoSerializer
    implements PrimitiveSerializer<TransportVehicleListItemDto> {
  @override
  final Iterable<Type> types = const [
    TransportVehicleListItemDto,
    _$TransportVehicleListItemDto,
  ];

  @override
  final String wireName = r'TransportVehicleListItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TransportVehicleListItemDto object, {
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
    yield r'vehicle_registration';
    yield serializers.serialize(
      object.vehicleRegistration,
      specifiedType: const FullType(String),
    );
    yield r'vehicle_type';
    yield serializers.serialize(
      object.vehicleType,
      specifiedType: const FullType(String),
    );
    yield r'make';
    yield object.make == null
        ? null
        : serializers.serialize(
            object.make,
            specifiedType: const FullType.nullable(String),
          );
    yield r'model';
    yield object.model == null
        ? null
        : serializers.serialize(
            object.model,
            specifiedType: const FullType.nullable(String),
          );
    yield r'year';
    yield object.year == null
        ? null
        : serializers.serialize(
            object.year,
            specifiedType: const FullType.nullable(num),
          );
    yield r'capacity';
    yield serializers.serialize(
      object.capacity,
      specifiedType: const FullType(num),
    );
    yield r'insurance_policy';
    yield object.insurancePolicy == null
        ? null
        : serializers.serialize(
            object.insurancePolicy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'insurance_expiry';
    yield object.insuranceExpiry == null
        ? null
        : serializers.serialize(
            object.insuranceExpiry,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'last_service_date';
    yield object.lastServiceDate == null
        ? null
        : serializers.serialize(
            object.lastServiceDate,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'next_service_due';
    yield object.nextServiceDue == null
        ? null
        : serializers.serialize(
            object.nextServiceDue,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'status';
    yield object.status == null
        ? null
        : serializers.serialize(
            object.status,
            specifiedType: const FullType.nullable(String),
          );
    yield r'condition';
    yield object.condition == null
        ? null
        : serializers.serialize(
            object.condition,
            specifiedType: const FullType.nullable(String),
          );
    yield r'fuel_type';
    yield object.fuelType == null
        ? null
        : serializers.serialize(
            object.fuelType,
            specifiedType: const FullType.nullable(String),
          );
    yield r'notes';
    yield object.notes == null
        ? null
        : serializers.serialize(
            object.notes,
            specifiedType: const FullType.nullable(String),
          );
    yield r'current_mileage';
    yield object.currentMileage == null
        ? null
        : serializers.serialize(
            object.currentMileage,
            specifiedType: const FullType.nullable(num),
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
    yield r'service_due';
    yield serializers.serialize(
      object.serviceDue,
      specifiedType: const FullType(bool),
    );
    yield r'driver_vehicle_assignments';
    yield serializers.serialize(
      object.driverVehicleAssignments,
      specifiedType: const FullType(BuiltList, [
        FullType(TransportVehicleAssignmentWithDriverDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TransportVehicleListItemDto object, {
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
    required TransportVehicleListItemDtoBuilder result,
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
        case r'vehicle_registration':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.vehicleRegistration = valueDes;
          break;
        case r'vehicle_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.vehicleType = valueDes;
          break;
        case r'make':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.make = valueDes;
          break;
        case r'model':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.model = valueDes;
          break;
        case r'year':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.year = valueDes;
          break;
        case r'capacity':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.capacity = valueDes;
          break;
        case r'insurance_policy':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.insurancePolicy = valueDes;
          break;
        case r'insurance_expiry':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.insuranceExpiry = valueDes;
          break;
        case r'last_service_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.lastServiceDate = valueDes;
          break;
        case r'next_service_due':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.nextServiceDue = valueDes;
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
        case r'condition':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.condition = valueDes;
          break;
        case r'fuel_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.fuelType = valueDes;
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
        case r'current_mileage':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.currentMileage = valueDes;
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
        case r'service_due':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.serviceDue = valueDes;
          break;
        case r'driver_vehicle_assignments':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TransportVehicleAssignmentWithDriverDto),
                    ]),
                  )
                  as BuiltList<TransportVehicleAssignmentWithDriverDto>;
          result.driverVehicleAssignments.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TransportVehicleListItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TransportVehicleListItemDtoBuilder();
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
