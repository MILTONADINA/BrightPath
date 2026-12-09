//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/vehicle_evidence_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_vehicle_dto.g.dart';

/// CreateVehicleDto
///
/// Properties:
/// * [vehicleRegistration] - Vehicle registration number
/// * [vehicleType] - Vehicle type
/// * [capacity] - Seating capacity
/// * [organizationId] - Organization ID
/// * [make] - Vehicle make
/// * [model] - Vehicle model
/// * [year] - Year of manufacture
/// * [status] - Vehicle status
/// * [insurancePolicy] - Insurance policy number
/// * [insuranceExpiry] - Insurance expiry date
/// * [fuelType] - Fuel type
/// * [condition] - Vehicle condition
/// * [notes] - Notes
/// * [intentId] - Client-minted id of this write. A replay of an intent that was already applied changes nothing, so a retried or stale request can never overwrite newer values or evidence.
/// * [evidence] - Safety evidence to record with the vehicle. The response reports records_complete / records_incomplete, computed against the school policy; the product never claims a vehicle is safe or fit.
@BuiltValue()
abstract class CreateVehicleDto
    implements Built<CreateVehicleDto, CreateVehicleDtoBuilder> {
  /// Vehicle registration number
  @BuiltValueField(wireName: r'vehicle_registration')
  String get vehicleRegistration;

  /// Vehicle type
  @BuiltValueField(wireName: r'vehicle_type')
  String get vehicleType;

  /// Seating capacity
  @BuiltValueField(wireName: r'capacity')
  int get capacity;

  /// Organization ID
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Vehicle make
  @BuiltValueField(wireName: r'make')
  String? get make;

  /// Vehicle model
  @BuiltValueField(wireName: r'model')
  String? get model;

  /// Year of manufacture
  @BuiltValueField(wireName: r'year')
  int? get year;

  /// Vehicle status
  @BuiltValueField(wireName: r'status')
  String? get status;

  /// Insurance policy number
  @BuiltValueField(wireName: r'insurance_policy')
  String? get insurancePolicy;

  /// Insurance expiry date
  @BuiltValueField(wireName: r'insurance_expiry')
  String? get insuranceExpiry;

  /// Fuel type
  @BuiltValueField(wireName: r'fuel_type')
  String? get fuelType;

  /// Vehicle condition
  @BuiltValueField(wireName: r'condition')
  String? get condition;

  /// Notes
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  /// Client-minted id of this write. A replay of an intent that was already applied changes nothing, so a retried or stale request can never overwrite newer values or evidence.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Safety evidence to record with the vehicle. The response reports records_complete / records_incomplete, computed against the school policy; the product never claims a vehicle is safe or fit.
  @BuiltValueField(wireName: r'evidence')
  BuiltList<VehicleEvidenceDto>? get evidence;

  CreateVehicleDto._();

  factory CreateVehicleDto([void updates(CreateVehicleDtoBuilder b)]) =
      _$CreateVehicleDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateVehicleDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateVehicleDto> get serializer =>
      _$CreateVehicleDtoSerializer();
}

class _$CreateVehicleDtoSerializer
    implements PrimitiveSerializer<CreateVehicleDto> {
  @override
  final Iterable<Type> types = const [CreateVehicleDto, _$CreateVehicleDto];

  @override
  final String wireName = r'CreateVehicleDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateVehicleDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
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
    yield r'capacity';
    yield serializers.serialize(
      object.capacity,
      specifiedType: const FullType(int),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    if (object.make != null) {
      yield r'make';
      yield serializers.serialize(
        object.make,
        specifiedType: const FullType(String),
      );
    }
    if (object.model != null) {
      yield r'model';
      yield serializers.serialize(
        object.model,
        specifiedType: const FullType(String),
      );
    }
    if (object.year != null) {
      yield r'year';
      yield serializers.serialize(
        object.year,
        specifiedType: const FullType(int),
      );
    }
    if (object.status != null) {
      yield r'status';
      yield serializers.serialize(
        object.status,
        specifiedType: const FullType(String),
      );
    }
    if (object.insurancePolicy != null) {
      yield r'insurance_policy';
      yield serializers.serialize(
        object.insurancePolicy,
        specifiedType: const FullType(String),
      );
    }
    if (object.insuranceExpiry != null) {
      yield r'insurance_expiry';
      yield serializers.serialize(
        object.insuranceExpiry,
        specifiedType: const FullType(String),
      );
    }
    if (object.fuelType != null) {
      yield r'fuel_type';
      yield serializers.serialize(
        object.fuelType,
        specifiedType: const FullType(String),
      );
    }
    if (object.condition != null) {
      yield r'condition';
      yield serializers.serialize(
        object.condition,
        specifiedType: const FullType(String),
      );
    }
    if (object.notes != null) {
      yield r'notes';
      yield serializers.serialize(
        object.notes,
        specifiedType: const FullType(String),
      );
    }
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    if (object.evidence != null) {
      yield r'evidence';
      yield serializers.serialize(
        object.evidence,
        specifiedType: const FullType(BuiltList, [
          FullType(VehicleEvidenceDto),
        ]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateVehicleDto object, {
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
    required CreateVehicleDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
        case r'capacity':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.capacity = valueDes;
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
        case r'make':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.make = valueDes;
          break;
        case r'model':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.model = valueDes;
          break;
        case r'year':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.year = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.status = valueDes;
          break;
        case r'insurance_policy':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.insurancePolicy = valueDes;
          break;
        case r'insurance_expiry':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.insuranceExpiry = valueDes;
          break;
        case r'fuel_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.fuelType = valueDes;
          break;
        case r'condition':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.condition = valueDes;
          break;
        case r'notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.notes = valueDes;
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
        case r'evidence':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(VehicleEvidenceDto),
                    ]),
                  )
                  as BuiltList<VehicleEvidenceDto>;
          result.evidence.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateVehicleDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateVehicleDtoBuilder();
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
