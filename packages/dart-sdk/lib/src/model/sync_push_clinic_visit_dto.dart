//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'sync_push_clinic_visit_dto.g.dart';

/// SyncPushClinicVisitDto
///
/// Properties:
/// * [id] - Client-generated visit UUID
/// * [studentId]
/// * [complaint]
/// * [visitDate] - Date the visit actually happened (YYYY-MM-DD), captured on-device at creation. It is required so replay never falls through to the database session date, which may differ from the tenant-local calendar day.
/// * [visitTime] - Time the visit actually happened (HH:mm or HH:mm:ss)
/// * [diagnosis]
/// * [treatment]
/// * [prescription]
/// * [temperature]
/// * [bloodPressure]
/// * [weight]
/// * [referredTo]
/// * [returnToClass]
/// * [notes]
/// * [status] - Must match the clinic_visits_status_check DB constraint — an invalid value would fail every replay and the offline visit would never sync.
/// * [baseUpdatedAt] - Client's last-known server updated_at (ISO8601)
@BuiltValue()
abstract class SyncPushClinicVisitDto
    implements Built<SyncPushClinicVisitDto, SyncPushClinicVisitDtoBuilder> {
  /// Client-generated visit UUID
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'complaint')
  String get complaint;

  /// Date the visit actually happened (YYYY-MM-DD), captured on-device at creation. It is required so replay never falls through to the database session date, which may differ from the tenant-local calendar day.
  @BuiltValueField(wireName: r'visit_date')
  String get visitDate;

  /// Time the visit actually happened (HH:mm or HH:mm:ss)
  @BuiltValueField(wireName: r'visit_time')
  String? get visitTime;

  @BuiltValueField(wireName: r'diagnosis')
  String? get diagnosis;

  @BuiltValueField(wireName: r'treatment')
  String? get treatment;

  @BuiltValueField(wireName: r'prescription')
  String? get prescription;

  @BuiltValueField(wireName: r'temperature')
  num? get temperature;

  @BuiltValueField(wireName: r'blood_pressure')
  String? get bloodPressure;

  @BuiltValueField(wireName: r'weight')
  num? get weight;

  @BuiltValueField(wireName: r'referred_to')
  String? get referredTo;

  @BuiltValueField(wireName: r'return_to_class')
  bool? get returnToClass;

  @BuiltValueField(wireName: r'notes')
  String? get notes;

  /// Must match the clinic_visits_status_check DB constraint — an invalid value would fail every replay and the offline visit would never sync.
  @BuiltValueField(wireName: r'status')
  SyncPushClinicVisitDtoStatusEnum? get status;
  // enum statusEnum {  observation,  discharged,  admitted,  referred,  };

  /// Client's last-known server updated_at (ISO8601)
  @BuiltValueField(wireName: r'_base_updated_at')
  String? get baseUpdatedAt;

  SyncPushClinicVisitDto._();

  factory SyncPushClinicVisitDto([
    void updates(SyncPushClinicVisitDtoBuilder b),
  ]) = _$SyncPushClinicVisitDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SyncPushClinicVisitDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SyncPushClinicVisitDto> get serializer =>
      _$SyncPushClinicVisitDtoSerializer();
}

class _$SyncPushClinicVisitDtoSerializer
    implements PrimitiveSerializer<SyncPushClinicVisitDto> {
  @override
  final Iterable<Type> types = const [
    SyncPushClinicVisitDto,
    _$SyncPushClinicVisitDto,
  ];

  @override
  final String wireName = r'SyncPushClinicVisitDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SyncPushClinicVisitDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'complaint';
    yield serializers.serialize(
      object.complaint,
      specifiedType: const FullType(String),
    );
    yield r'visit_date';
    yield serializers.serialize(
      object.visitDate,
      specifiedType: const FullType(String),
    );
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
    if (object.status != null) {
      yield r'status';
      yield serializers.serialize(
        object.status,
        specifiedType: const FullType(SyncPushClinicVisitDtoStatusEnum),
      );
    }
    if (object.baseUpdatedAt != null) {
      yield r'_base_updated_at';
      yield serializers.serialize(
        object.baseUpdatedAt,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    SyncPushClinicVisitDto object, {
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
    required SyncPushClinicVisitDtoBuilder result,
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
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SyncPushClinicVisitDtoStatusEnum,
                    ),
                  )
                  as SyncPushClinicVisitDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'_base_updated_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.baseUpdatedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SyncPushClinicVisitDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SyncPushClinicVisitDtoBuilder();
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

class SyncPushClinicVisitDtoStatusEnum extends EnumClass {
  /// Must match the clinic_visits_status_check DB constraint — an invalid value would fail every replay and the offline visit would never sync.
  @BuiltValueEnumConst(wireName: r'observation')
  static const SyncPushClinicVisitDtoStatusEnum observation =
      _$syncPushClinicVisitDtoStatusEnum_observation;

  /// Must match the clinic_visits_status_check DB constraint — an invalid value would fail every replay and the offline visit would never sync.
  @BuiltValueEnumConst(wireName: r'discharged')
  static const SyncPushClinicVisitDtoStatusEnum discharged =
      _$syncPushClinicVisitDtoStatusEnum_discharged;

  /// Must match the clinic_visits_status_check DB constraint — an invalid value would fail every replay and the offline visit would never sync.
  @BuiltValueEnumConst(wireName: r'admitted')
  static const SyncPushClinicVisitDtoStatusEnum admitted =
      _$syncPushClinicVisitDtoStatusEnum_admitted;

  /// Must match the clinic_visits_status_check DB constraint — an invalid value would fail every replay and the offline visit would never sync.
  @BuiltValueEnumConst(wireName: r'referred')
  static const SyncPushClinicVisitDtoStatusEnum referred =
      _$syncPushClinicVisitDtoStatusEnum_referred;

  static Serializer<SyncPushClinicVisitDtoStatusEnum> get serializer =>
      _$syncPushClinicVisitDtoStatusEnumSerializer;

  const SyncPushClinicVisitDtoStatusEnum._(String name) : super(name);

  static BuiltSet<SyncPushClinicVisitDtoStatusEnum> get values =>
      _$syncPushClinicVisitDtoStatusEnumValues;
  static SyncPushClinicVisitDtoStatusEnum valueOf(String name) =>
      _$syncPushClinicVisitDtoStatusEnumValueOf(name);
}
