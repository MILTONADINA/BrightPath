//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/transport_driver_assignment_with_vehicle_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transport_driver_detail_dto.g.dart';

/// TransportDriverDetailDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [organizationId]
/// * [staffId]
/// * [firstName]
/// * [lastName]
/// * [phone]
/// * [nationalId]
/// * [licenseNumber]
/// * [licenseExpiry]
/// * [licenseClass]
/// * [dateOfBirth]
/// * [hireDate]
/// * [emergencyContactName]
/// * [emergencyContactPhone]
/// * [status]
/// * [notes]
/// * [createdAt]
/// * [updatedAt]
/// * [driverVehicleAssignments]
@BuiltValue()
abstract class TransportDriverDetailDto
    implements
        Built<TransportDriverDetailDto, TransportDriverDetailDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'staff_id')
  String? get staffId;

  @BuiltValueField(wireName: r'first_name')
  String get firstName;

  @BuiltValueField(wireName: r'last_name')
  String get lastName;

  @BuiltValueField(wireName: r'phone')
  String get phone;

  @BuiltValueField(wireName: r'national_id')
  String? get nationalId;

  @BuiltValueField(wireName: r'license_number')
  String get licenseNumber;

  @BuiltValueField(wireName: r'license_expiry')
  DateTime get licenseExpiry;

  @BuiltValueField(wireName: r'license_class')
  String? get licenseClass;

  @BuiltValueField(wireName: r'date_of_birth')
  DateTime? get dateOfBirth;

  @BuiltValueField(wireName: r'hire_date')
  DateTime? get hireDate;

  @BuiltValueField(wireName: r'emergency_contact_name')
  String? get emergencyContactName;

  @BuiltValueField(wireName: r'emergency_contact_phone')
  String? get emergencyContactPhone;

  @BuiltValueField(wireName: r'status')
  String? get status;

  @BuiltValueField(wireName: r'notes')
  String? get notes;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime get updatedAt;

  @BuiltValueField(wireName: r'driver_vehicle_assignments')
  BuiltList<TransportDriverAssignmentWithVehicleDto>
  get driverVehicleAssignments;

  TransportDriverDetailDto._();

  factory TransportDriverDetailDto([
    void updates(TransportDriverDetailDtoBuilder b),
  ]) = _$TransportDriverDetailDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TransportDriverDetailDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TransportDriverDetailDto> get serializer =>
      _$TransportDriverDetailDtoSerializer();
}

class _$TransportDriverDetailDtoSerializer
    implements PrimitiveSerializer<TransportDriverDetailDto> {
  @override
  final Iterable<Type> types = const [
    TransportDriverDetailDto,
    _$TransportDriverDetailDto,
  ];

  @override
  final String wireName = r'TransportDriverDetailDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TransportDriverDetailDto object, {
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
    yield object.staffId == null
        ? null
        : serializers.serialize(
            object.staffId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'first_name';
    yield serializers.serialize(
      object.firstName,
      specifiedType: const FullType(String),
    );
    yield r'last_name';
    yield serializers.serialize(
      object.lastName,
      specifiedType: const FullType(String),
    );
    yield r'phone';
    yield serializers.serialize(
      object.phone,
      specifiedType: const FullType(String),
    );
    yield r'national_id';
    yield object.nationalId == null
        ? null
        : serializers.serialize(
            object.nationalId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'license_number';
    yield serializers.serialize(
      object.licenseNumber,
      specifiedType: const FullType(String),
    );
    yield r'license_expiry';
    yield serializers.serialize(
      object.licenseExpiry,
      specifiedType: const FullType(DateTime),
    );
    yield r'license_class';
    yield object.licenseClass == null
        ? null
        : serializers.serialize(
            object.licenseClass,
            specifiedType: const FullType.nullable(String),
          );
    yield r'date_of_birth';
    yield object.dateOfBirth == null
        ? null
        : serializers.serialize(
            object.dateOfBirth,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'hire_date';
    yield object.hireDate == null
        ? null
        : serializers.serialize(
            object.hireDate,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'emergency_contact_name';
    yield object.emergencyContactName == null
        ? null
        : serializers.serialize(
            object.emergencyContactName,
            specifiedType: const FullType.nullable(String),
          );
    yield r'emergency_contact_phone';
    yield object.emergencyContactPhone == null
        ? null
        : serializers.serialize(
            object.emergencyContactPhone,
            specifiedType: const FullType.nullable(String),
          );
    yield r'status';
    yield object.status == null
        ? null
        : serializers.serialize(
            object.status,
            specifiedType: const FullType.nullable(String),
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
    yield r'driver_vehicle_assignments';
    yield serializers.serialize(
      object.driverVehicleAssignments,
      specifiedType: const FullType(BuiltList, [
        FullType(TransportDriverAssignmentWithVehicleDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TransportDriverDetailDto object, {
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
    required TransportDriverDetailDtoBuilder result,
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
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.staffId = valueDes;
          break;
        case r'first_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.firstName = valueDes;
          break;
        case r'last_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.lastName = valueDes;
          break;
        case r'phone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.phone = valueDes;
          break;
        case r'national_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.nationalId = valueDes;
          break;
        case r'license_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.licenseNumber = valueDes;
          break;
        case r'license_expiry':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.licenseExpiry = valueDes;
          break;
        case r'license_class':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.licenseClass = valueDes;
          break;
        case r'date_of_birth':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.dateOfBirth = valueDes;
          break;
        case r'hire_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.hireDate = valueDes;
          break;
        case r'emergency_contact_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.emergencyContactName = valueDes;
          break;
        case r'emergency_contact_phone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.emergencyContactPhone = valueDes;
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
        case r'driver_vehicle_assignments':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TransportDriverAssignmentWithVehicleDto),
                    ]),
                  )
                  as BuiltList<TransportDriverAssignmentWithVehicleDto>;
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
  TransportDriverDetailDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TransportDriverDetailDtoBuilder();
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
