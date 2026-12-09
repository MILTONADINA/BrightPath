//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'clinical_create_encounter_dto.g.dart';

/// ClinicalCreateEncounterDto
///
/// Properties:
/// * [intentId] - Client intent id (FR-011). A replay with the same intent, learner and content returns the same encounter; the same intent with any other learner or content is a 409 conflict.
/// * [learnerId] - The exact learner (student) id
/// * [complaint] - Presenting complaint, entered by the clinician
/// * [status] - Visit disposition
/// * [visitDate] - Tenant-local calendar day of the visit (YYYY-MM-DD), captured by the client.
/// * [visitTime] - HH:mm or HH:mm:ss
/// * [diagnosis] - Clinician-entered diagnosis. The platform never supplies one.
/// * [treatment] - Clinician-entered treatment. The platform never supplies one.
/// * [prescription] - Clinician-entered prescription text. The platform never supplies a dosage; a medication order is a separate record (FR-003).
/// * [temperature] - Celsius
/// * [bloodPressure]
/// * [weight] - Kilograms
/// * [referredTo]
/// * [returnToClass]
/// * [notes] - Clinical free text
@BuiltValue()
abstract class ClinicalCreateEncounterDto
    implements
        Built<ClinicalCreateEncounterDto, ClinicalCreateEncounterDtoBuilder> {
  /// Client intent id (FR-011). A replay with the same intent, learner and content returns the same encounter; the same intent with any other learner or content is a 409 conflict.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The exact learner (student) id
  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  /// Presenting complaint, entered by the clinician
  @BuiltValueField(wireName: r'complaint')
  String get complaint;

  /// Visit disposition
  @BuiltValueField(wireName: r'status')
  ClinicalCreateEncounterDtoStatusEnum? get status;
  // enum statusEnum {  observation,  discharged,  admitted,  referred,  };

  /// Tenant-local calendar day of the visit (YYYY-MM-DD), captured by the client.
  @BuiltValueField(wireName: r'visit_date')
  String get visitDate;

  /// HH:mm or HH:mm:ss
  @BuiltValueField(wireName: r'visit_time')
  String? get visitTime;

  /// Clinician-entered diagnosis. The platform never supplies one.
  @BuiltValueField(wireName: r'diagnosis')
  String? get diagnosis;

  /// Clinician-entered treatment. The platform never supplies one.
  @BuiltValueField(wireName: r'treatment')
  String? get treatment;

  /// Clinician-entered prescription text. The platform never supplies a dosage; a medication order is a separate record (FR-003).
  @BuiltValueField(wireName: r'prescription')
  String? get prescription;

  /// Celsius
  @BuiltValueField(wireName: r'temperature')
  num? get temperature;

  @BuiltValueField(wireName: r'blood_pressure')
  String? get bloodPressure;

  /// Kilograms
  @BuiltValueField(wireName: r'weight')
  num? get weight;

  @BuiltValueField(wireName: r'referred_to')
  String? get referredTo;

  @BuiltValueField(wireName: r'return_to_class')
  bool? get returnToClass;

  /// Clinical free text
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  ClinicalCreateEncounterDto._();

  factory ClinicalCreateEncounterDto([
    void updates(ClinicalCreateEncounterDtoBuilder b),
  ]) = _$ClinicalCreateEncounterDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ClinicalCreateEncounterDtoBuilder b) =>
      b..status = ClinicalCreateEncounterDtoStatusEnum.valueOf('observation');

  @BuiltValueSerializer(custom: true)
  static Serializer<ClinicalCreateEncounterDto> get serializer =>
      _$ClinicalCreateEncounterDtoSerializer();
}

class _$ClinicalCreateEncounterDtoSerializer
    implements PrimitiveSerializer<ClinicalCreateEncounterDto> {
  @override
  final Iterable<Type> types = const [
    ClinicalCreateEncounterDto,
    _$ClinicalCreateEncounterDto,
  ];

  @override
  final String wireName = r'ClinicalCreateEncounterDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ClinicalCreateEncounterDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
      specifiedType: const FullType(String),
    );
    yield r'complaint';
    yield serializers.serialize(
      object.complaint,
      specifiedType: const FullType(String),
    );
    if (object.status != null) {
      yield r'status';
      yield serializers.serialize(
        object.status,
        specifiedType: const FullType(ClinicalCreateEncounterDtoStatusEnum),
      );
    }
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
  }

  @override
  Object serialize(
    Serializers serializers,
    ClinicalCreateEncounterDto object, {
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
    required ClinicalCreateEncounterDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'learner_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerId = valueDes;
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
                      ClinicalCreateEncounterDtoStatusEnum,
                    ),
                  )
                  as ClinicalCreateEncounterDtoStatusEnum;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ClinicalCreateEncounterDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ClinicalCreateEncounterDtoBuilder();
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

class ClinicalCreateEncounterDtoStatusEnum extends EnumClass {
  /// Visit disposition
  @BuiltValueEnumConst(wireName: r'observation')
  static const ClinicalCreateEncounterDtoStatusEnum observation =
      _$clinicalCreateEncounterDtoStatusEnum_observation;

  /// Visit disposition
  @BuiltValueEnumConst(wireName: r'discharged')
  static const ClinicalCreateEncounterDtoStatusEnum discharged =
      _$clinicalCreateEncounterDtoStatusEnum_discharged;

  /// Visit disposition
  @BuiltValueEnumConst(wireName: r'admitted')
  static const ClinicalCreateEncounterDtoStatusEnum admitted =
      _$clinicalCreateEncounterDtoStatusEnum_admitted;

  /// Visit disposition
  @BuiltValueEnumConst(wireName: r'referred')
  static const ClinicalCreateEncounterDtoStatusEnum referred =
      _$clinicalCreateEncounterDtoStatusEnum_referred;

  static Serializer<ClinicalCreateEncounterDtoStatusEnum> get serializer =>
      _$clinicalCreateEncounterDtoStatusEnumSerializer;

  const ClinicalCreateEncounterDtoStatusEnum._(String name) : super(name);

  static BuiltSet<ClinicalCreateEncounterDtoStatusEnum> get values =>
      _$clinicalCreateEncounterDtoStatusEnumValues;
  static ClinicalCreateEncounterDtoStatusEnum valueOf(String name) =>
      _$clinicalCreateEncounterDtoStatusEnumValueOf(name);
}
