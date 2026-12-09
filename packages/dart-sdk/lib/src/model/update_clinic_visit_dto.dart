//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_clinic_visit_dto.g.dart';

/// UpdateClinicVisitDto
///
/// Properties:
/// * [id] - Client-supplied id (offline idempotency). A device mints one UUID, reuses it for the online POST and the offline-replay op, so a write the server committed but whose response was lost dedupes on replay instead of inserting a second medical record.
/// * [studentId] - Student UUID
/// * [complaint] - Presenting complaint / reason for the visit
/// * [status] - Visit disposition
/// * [visitDate] - Tenant-local visit date (ISO, YYYY-MM-DD), captured by the client. Required because the database session date cannot represent every tenant timezone.
/// * [visitTime] - Visit time (HH:mm or HH:mm:ss). Defaults to now.
/// * [diagnosis] - Clinical diagnosis
/// * [treatment] - Treatment administered
/// * [prescription] - Prescription issued
/// * [temperature] - Body temperature (°C)
/// * [bloodPressure] - Blood pressure
/// * [weight] - Weight (kg)
/// * [referredTo] - Facility/person the student was referred to
/// * [returnToClass] - Whether the student returned to class
/// * [notes] - Free-form notes
/// * [intentId] - Client intent id (FR-011). Binds this update to one effect; a replay with the same intent returns the same visit.
@BuiltValue()
abstract class UpdateClinicVisitDto
    implements Built<UpdateClinicVisitDto, UpdateClinicVisitDtoBuilder> {
  /// Client-supplied id (offline idempotency). A device mints one UUID, reuses it for the online POST and the offline-replay op, so a write the server committed but whose response was lost dedupes on replay instead of inserting a second medical record.
  @BuiltValueField(wireName: r'id')
  String? get id;

  /// Student UUID
  @BuiltValueField(wireName: r'student_id')
  String? get studentId;

  /// Presenting complaint / reason for the visit
  @BuiltValueField(wireName: r'complaint')
  String? get complaint;

  /// Visit disposition
  @BuiltValueField(wireName: r'status')
  UpdateClinicVisitDtoStatusEnum? get status;
  // enum statusEnum {  observation,  discharged,  admitted,  referred,  };

  /// Tenant-local visit date (ISO, YYYY-MM-DD), captured by the client. Required because the database session date cannot represent every tenant timezone.
  @BuiltValueField(wireName: r'visit_date')
  String? get visitDate;

  /// Visit time (HH:mm or HH:mm:ss). Defaults to now.
  @BuiltValueField(wireName: r'visit_time')
  String? get visitTime;

  /// Clinical diagnosis
  @BuiltValueField(wireName: r'diagnosis')
  String? get diagnosis;

  /// Treatment administered
  @BuiltValueField(wireName: r'treatment')
  String? get treatment;

  /// Prescription issued
  @BuiltValueField(wireName: r'prescription')
  String? get prescription;

  /// Body temperature (°C)
  @BuiltValueField(wireName: r'temperature')
  num? get temperature;

  /// Blood pressure
  @BuiltValueField(wireName: r'blood_pressure')
  String? get bloodPressure;

  /// Weight (kg)
  @BuiltValueField(wireName: r'weight')
  num? get weight;

  /// Facility/person the student was referred to
  @BuiltValueField(wireName: r'referred_to')
  String? get referredTo;

  /// Whether the student returned to class
  @BuiltValueField(wireName: r'return_to_class')
  bool? get returnToClass;

  /// Free-form notes
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  /// Client intent id (FR-011). Binds this update to one effect; a replay with the same intent returns the same visit.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  UpdateClinicVisitDto._();

  factory UpdateClinicVisitDto([void updates(UpdateClinicVisitDtoBuilder b)]) =
      _$UpdateClinicVisitDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateClinicVisitDtoBuilder b) =>
      b..status = UpdateClinicVisitDtoStatusEnum.valueOf('observation');

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateClinicVisitDto> get serializer =>
      _$UpdateClinicVisitDtoSerializer();
}

class _$UpdateClinicVisitDtoSerializer
    implements PrimitiveSerializer<UpdateClinicVisitDto> {
  @override
  final Iterable<Type> types = const [
    UpdateClinicVisitDto,
    _$UpdateClinicVisitDto,
  ];

  @override
  final String wireName = r'UpdateClinicVisitDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateClinicVisitDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.id != null) {
      yield r'id';
      yield serializers.serialize(
        object.id,
        specifiedType: const FullType(String),
      );
    }
    if (object.studentId != null) {
      yield r'student_id';
      yield serializers.serialize(
        object.studentId,
        specifiedType: const FullType(String),
      );
    }
    if (object.complaint != null) {
      yield r'complaint';
      yield serializers.serialize(
        object.complaint,
        specifiedType: const FullType(String),
      );
    }
    if (object.status != null) {
      yield r'status';
      yield serializers.serialize(
        object.status,
        specifiedType: const FullType(UpdateClinicVisitDtoStatusEnum),
      );
    }
    if (object.visitDate != null) {
      yield r'visit_date';
      yield serializers.serialize(
        object.visitDate,
        specifiedType: const FullType(String),
      );
    }
    if (object.visitTime != null) {
      yield r'visit_time';
      yield serializers.serialize(
        object.visitTime,
        specifiedType: const FullType(String),
      );
    }
    if (object.diagnosis != null) {
      yield r'diagnosis';
      yield serializers.serialize(
        object.diagnosis,
        specifiedType: const FullType(String),
      );
    }
    if (object.treatment != null) {
      yield r'treatment';
      yield serializers.serialize(
        object.treatment,
        specifiedType: const FullType(String),
      );
    }
    if (object.prescription != null) {
      yield r'prescription';
      yield serializers.serialize(
        object.prescription,
        specifiedType: const FullType(String),
      );
    }
    if (object.temperature != null) {
      yield r'temperature';
      yield serializers.serialize(
        object.temperature,
        specifiedType: const FullType(num),
      );
    }
    if (object.bloodPressure != null) {
      yield r'blood_pressure';
      yield serializers.serialize(
        object.bloodPressure,
        specifiedType: const FullType(String),
      );
    }
    if (object.weight != null) {
      yield r'weight';
      yield serializers.serialize(
        object.weight,
        specifiedType: const FullType(num),
      );
    }
    if (object.referredTo != null) {
      yield r'referred_to';
      yield serializers.serialize(
        object.referredTo,
        specifiedType: const FullType(String),
      );
    }
    if (object.returnToClass != null) {
      yield r'return_to_class';
      yield serializers.serialize(
        object.returnToClass,
        specifiedType: const FullType(bool),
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
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateClinicVisitDto object, {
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
    required UpdateClinicVisitDtoBuilder result,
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
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'complaint':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.complaint = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UpdateClinicVisitDtoStatusEnum,
                    ),
                  )
                  as UpdateClinicVisitDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'visit_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.visitDate = valueDes;
          break;
        case r'visit_time':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.visitTime = valueDes;
          break;
        case r'diagnosis':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.diagnosis = valueDes;
          break;
        case r'treatment':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.treatment = valueDes;
          break;
        case r'prescription':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.prescription = valueDes;
          break;
        case r'temperature':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.temperature = valueDes;
          break;
        case r'blood_pressure':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.bloodPressure = valueDes;
          break;
        case r'weight':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.weight = valueDes;
          break;
        case r'referred_to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.referredTo = valueDes;
          break;
        case r'return_to_class':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.returnToClass = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateClinicVisitDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateClinicVisitDtoBuilder();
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

class UpdateClinicVisitDtoStatusEnum extends EnumClass {
  /// Visit disposition
  @BuiltValueEnumConst(wireName: r'observation')
  static const UpdateClinicVisitDtoStatusEnum observation =
      _$updateClinicVisitDtoStatusEnum_observation;

  /// Visit disposition
  @BuiltValueEnumConst(wireName: r'discharged')
  static const UpdateClinicVisitDtoStatusEnum discharged =
      _$updateClinicVisitDtoStatusEnum_discharged;

  /// Visit disposition
  @BuiltValueEnumConst(wireName: r'admitted')
  static const UpdateClinicVisitDtoStatusEnum admitted =
      _$updateClinicVisitDtoStatusEnum_admitted;

  /// Visit disposition
  @BuiltValueEnumConst(wireName: r'referred')
  static const UpdateClinicVisitDtoStatusEnum referred =
      _$updateClinicVisitDtoStatusEnum_referred;

  static Serializer<UpdateClinicVisitDtoStatusEnum> get serializer =>
      _$updateClinicVisitDtoStatusEnumSerializer;

  const UpdateClinicVisitDtoStatusEnum._(String name) : super(name);

  static BuiltSet<UpdateClinicVisitDtoStatusEnum> get values =>
      _$updateClinicVisitDtoStatusEnumValues;
  static UpdateClinicVisitDtoStatusEnum valueOf(String name) =>
      _$updateClinicVisitDtoStatusEnumValueOf(name);
}
