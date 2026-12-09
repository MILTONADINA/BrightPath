//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/transport_driver_summary_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transport_vehicle_assignment_with_driver_dto.g.dart';

/// TransportVehicleAssignmentWithDriverDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [driverId]
/// * [vehicleId]
/// * [routeId]
/// * [assignmentDate]
/// * [endDate]
/// * [isPrimary]
/// * [notes]
/// * [createdAt]
/// * [updatedAt]
/// * [transportDrivers]
@BuiltValue()
abstract class TransportVehicleAssignmentWithDriverDto
    implements
        Built<
          TransportVehicleAssignmentWithDriverDto,
          TransportVehicleAssignmentWithDriverDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'driver_id')
  String get driverId;

  @BuiltValueField(wireName: r'vehicle_id')
  String get vehicleId;

  @BuiltValueField(wireName: r'route_id')
  String? get routeId;

  @BuiltValueField(wireName: r'assignment_date')
  DateTime get assignmentDate;

  @BuiltValueField(wireName: r'end_date')
  DateTime? get endDate;

  @BuiltValueField(wireName: r'is_primary')
  bool? get isPrimary;

  @BuiltValueField(wireName: r'notes')
  String? get notes;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime get updatedAt;

  @BuiltValueField(wireName: r'transport_drivers')
  TransportDriverSummaryDto get transportDrivers;

  TransportVehicleAssignmentWithDriverDto._();

  factory TransportVehicleAssignmentWithDriverDto([
    void updates(TransportVehicleAssignmentWithDriverDtoBuilder b),
  ]) = _$TransportVehicleAssignmentWithDriverDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TransportVehicleAssignmentWithDriverDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TransportVehicleAssignmentWithDriverDto> get serializer =>
      _$TransportVehicleAssignmentWithDriverDtoSerializer();
}

class _$TransportVehicleAssignmentWithDriverDtoSerializer
    implements PrimitiveSerializer<TransportVehicleAssignmentWithDriverDto> {
  @override
  final Iterable<Type> types = const [
    TransportVehicleAssignmentWithDriverDto,
    _$TransportVehicleAssignmentWithDriverDto,
  ];

  @override
  final String wireName = r'TransportVehicleAssignmentWithDriverDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TransportVehicleAssignmentWithDriverDto object, {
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
    yield r'driver_id';
    yield serializers.serialize(
      object.driverId,
      specifiedType: const FullType(String),
    );
    yield r'vehicle_id';
    yield serializers.serialize(
      object.vehicleId,
      specifiedType: const FullType(String),
    );
    yield r'route_id';
    yield object.routeId == null
        ? null
        : serializers.serialize(
            object.routeId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'assignment_date';
    yield serializers.serialize(
      object.assignmentDate,
      specifiedType: const FullType(DateTime),
    );
    yield r'end_date';
    yield object.endDate == null
        ? null
        : serializers.serialize(
            object.endDate,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'is_primary';
    yield object.isPrimary == null
        ? null
        : serializers.serialize(
            object.isPrimary,
            specifiedType: const FullType.nullable(bool),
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
    yield r'transport_drivers';
    yield serializers.serialize(
      object.transportDrivers,
      specifiedType: const FullType(TransportDriverSummaryDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TransportVehicleAssignmentWithDriverDto object, {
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
    required TransportVehicleAssignmentWithDriverDtoBuilder result,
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
        case r'driver_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.driverId = valueDes;
          break;
        case r'vehicle_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.vehicleId = valueDes;
          break;
        case r'route_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.routeId = valueDes;
          break;
        case r'assignment_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.assignmentDate = valueDes;
          break;
        case r'end_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.endDate = valueDes;
          break;
        case r'is_primary':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(bool),
                  )
                  as bool?;
          if (valueDes == null) continue;
          result.isPrimary = valueDes;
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
        case r'transport_drivers':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(TransportDriverSummaryDto),
                  )
                  as TransportDriverSummaryDto;
          result.transportDrivers.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TransportVehicleAssignmentWithDriverDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TransportVehicleAssignmentWithDriverDtoBuilder();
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
